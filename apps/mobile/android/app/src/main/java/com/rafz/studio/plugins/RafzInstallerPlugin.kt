package com.rafz.studio.plugins

import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import androidx.core.content.pm.PackageInfoCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.io.BufferedInputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.ConcurrentHashMap

@CapacitorPlugin(name = "RafzInstaller")
class RafzInstallerPlugin : Plugin() {

    private val pluginScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val activeDownloads = ConcurrentHashMap<String, Job>()

    private fun sanitizeFileKey(raw: String): String {
        return raw.replace(Regex("[^a-zA-Z0-9._-]"), "_")
    }

    private fun getPackageInfoCompat(packageId: String): PackageInfo? {
        val pm = context.packageManager
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.getPackageInfo(packageId, PackageManager.PackageInfoFlags.of(0))
            } else {
                @Suppress("DEPRECATION")
                pm.getPackageInfo(packageId, 0)
            }
        } catch (_: PackageManager.NameNotFoundException) {
            null
        }
    }

    @PluginMethod
    fun getAppInfo(call: PluginCall) {
        val packageId = call.getString("packageId")?.trim().orEmpty()
        if (packageId.isEmpty()) {
            call.reject("packageId é obrigatório")
            return
        }

        val info = getPackageInfoCompat(packageId)
        val result = JSObject()
        if (info == null) {
            result.put("installed", false)
            result.put("versionName", JSObject.NULL)
            result.put("versionCode", 0)
        } else {
            result.put("installed", true)
            result.put("versionName", info.versionName ?: "0.0.0")
            result.put("versionCode", PackageInfoCompat.getLongVersionCode(info))
        }
        call.resolve(result)
    }

    @PluginMethod
    fun getSelfVersion(call: PluginCall) {
        val info = getPackageInfoCompat(context.packageName)
        val result = JSObject()
        result.put("packageId", context.packageName)
        result.put("versionName", info?.versionName ?: "1.0.0")
        result.put("versionCode", if (info != null) PackageInfoCompat.getLongVersionCode(info) else 10000L)
        call.resolve(result)
    }

    @PluginMethod
    fun canRequestPackageInstalls(call: PluginCall) {
        val allowed = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.packageManager.canRequestPackageInstalls()
        } else {
            true
        }
        val result = JSObject()
        result.put("allowed", allowed)
        call.resolve(result)
    }

    @PluginMethod
    fun openInstallPermissionSettings(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val intent = Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:${context.packageName}")
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        }
        call.resolve()
    }

    @PluginMethod
    fun downloadAndVerifyApk(call: PluginCall) {
        val appId = call.getString("appId")?.trim().orEmpty()
        val urlString = call.getString("url")?.trim().orEmpty()
        val expectedSha = call.getString("sha256")?.trim()?.lowercase().orEmpty()
        val expectedSize = call.getLong("expectedSizeBytes") ?: 0L

        if (appId.isEmpty() || urlString.isEmpty()) {
            call.reject("appId e url são obrigatórios")
            return
        }

        // Prevent duplicate concurrent download for the same appId
        activeDownloads.remove(appId)?.cancel()

        val safeKey = sanitizeFileKey(appId)
        val apkDir = File(context.cacheDir, "apks").apply { mkdirs() }
        val partFile = File(apkDir, "$safeKey.apk.part")
        val finalFile = File(apkDir, "$safeKey.apk")

        val job = pluginScope.launch {
            var connection: HttpURLConnection? = null
            try {
                var currentUrl = urlString
                var redirects = 0
                while (redirects < 5) {
                    val parsed = URL(currentUrl)
                    if (parsed.protocol != "https" && parsed.protocol != "http") {
                        throw IllegalArgumentException("URL de APK deve usar http ou https")
                    }
                    val conn = (parsed.openConnection() as HttpURLConnection).apply {
                        // Manual redirect loop handles HTTP -> HTTPS GitHub Releases hops cleanly
                        instanceFollowRedirects = false
                        connectTimeout = 15_000
                        readTimeout = 30_000
                        setRequestProperty("User-Agent", "RafzStudio-Mobile/1.0")
                    }
                    val code = conn.responseCode
                    if (code in 300..399) {
                        val location = conn.getHeaderField("Location")
                        conn.disconnect()
                        if (location.isNullOrBlank()) {
                            throw IllegalStateException("Redirecionamento inválido sem header Location")
                        }
                        currentUrl = URL(parsed, location).toString()
                        redirects++
                        continue
                    }
                    if (code != HttpURLConnection.HTTP_OK) {
                        conn.disconnect()
                        throw IllegalStateException("Servidor retornou HTTP $code")
                    }
                    connection = conn
                    break
                }

                val activeConn = connection
                    ?: throw IllegalStateException("Excesso de redirecionamentos")

                val contentLength = activeConn.contentLengthLong
                val totalBytes = if (contentLength > 0) contentLength else expectedSize

                var downloadedBytes = 0L
                var lastTickMs = System.currentTimeMillis()
                var lastTickBytes = 0L
                var smoothedSpeed = 0.0

                BufferedInputStream(activeConn.inputStream, 32 * 1024).use { input ->
                    FileOutputStream(partFile).use { output ->
                        val buffer = ByteArray(32 * 1024)
                        while (isActive) {
                            val read = input.read(buffer)
                            if (read == -1) break
                            output.write(buffer, 0, read)
                            downloadedBytes += read

                            val now = System.currentTimeMillis()
                            val elapsedSec = (now - lastTickMs) / 1000.0
                            if (elapsedSec >= 0.14) {
                                val instantSpeed = (downloadedBytes - lastTickBytes) / elapsedSec
                                smoothedSpeed = if (smoothedSpeed == 0.0) {
                                    instantSpeed
                                } else {
                                    smoothedSpeed * 0.7 + instantSpeed * 0.3
                                }
                                val remaining = (totalBytes - downloadedBytes).coerceAtLeast(0L)
                                val etaSeconds = if (smoothedSpeed > 0.0) remaining / smoothedSpeed else 0.0
                                val percent = if (totalBytes > 0L) (downloadedBytes * 100.0) / totalBytes else 0.0

                                notifyListeners(
                                    "downloadProgress",
                                    JSObject().apply {
                                        put("appId", appId)
                                        put("phase", "downloading")
                                        put("progress", percent.coerceIn(0.0, 100.0))
                                        put("downloadedBytes", downloadedBytes)
                                        put("totalBytes", totalBytes)
                                        put("speedBytesPerSec", smoothedSpeed)
                                        put("etaSeconds", etaSeconds)
                                    }
                                )

                                lastTickMs = now
                                lastTickBytes = downloadedBytes
                            }
                        }
                    }
                }

                if (!isActive) {
                    partFile.delete()
                    call.reject("Download cancelado")
                    return@launch
                }

                // Mandatory streaming SHA-256 verification (throttled bridge events!)
                val digest = MessageDigest.getInstance("SHA-256")
                val fileLength = partFile.length()
                var hashedBytes = 0L
                var lastVerifyTickMs = 0L

                FileInputStream(partFile).use { fis ->
                    val hashBuffer = ByteArray(64 * 1024)
                    while (isActive) {
                        val read = fis.read(hashBuffer)
                        if (read == -1) break
                        digest.update(hashBuffer, 0, read)
                        hashedBytes += read

                        val now = System.currentTimeMillis()
                        if (now - lastVerifyTickMs >= 100L || hashedBytes >= fileLength) {
                            lastVerifyTickMs = now
                            val pct = if (fileLength > 0L) (hashedBytes * 100.0) / fileLength else 100.0
                            notifyListeners(
                                "downloadProgress",
                                JSObject().apply {
                                    put("appId", appId)
                                    put("phase", "verifying")
                                    put("progress", pct.coerceIn(0.0, 100.0))
                                    put("downloadedBytes", fileLength)
                                    put("totalBytes", fileLength)
                                    put("speedBytesPerSec", 0.0)
                                    put("etaSeconds", 0.0)
                                }
                            )
                        }
                    }
                }

                if (!isActive) {
                    partFile.delete()
                    call.reject("Download cancelado")
                    return@launch
                }

                val computedSha = digest.digest().joinToString("") { "%02x".format(it) }
                if (expectedSha.isNotEmpty() && computedSha != expectedSha) {
                    partFile.delete()
                    call.reject("Falha de integridade SHA-256. Arquivo descartado por segurança.")
                    return@launch
                }

                if (finalFile.exists()) finalFile.delete()
                if (!partFile.renameTo(finalFile)) {
                    partFile.copyTo(finalFile, overwrite = true)
                    partFile.delete()
                }

                call.resolve(
                    JSObject().apply {
                        put("filePath", finalFile.absolutePath)
                        put("sha256", computedSha)
                        put("fileSizeBytes", finalFile.length())
                    }
                )
            } catch (_: CancellationException) {
                partFile.delete()
                call.reject("Download cancelado")
            } catch (err: Exception) {
                partFile.delete()
                call.reject(err.message ?: "Erro ao baixar ou validar o APK")
            } finally {
                connection?.disconnect()
                activeDownloads.remove(appId)
            }
        }

        activeDownloads[appId] = job
    }

    @PluginMethod
    fun cancelDownload(call: PluginCall) {
        val appId = call.getString("appId")?.trim().orEmpty()
        if (appId.isNotEmpty()) {
            activeDownloads.remove(appId)?.cancel()
            val safeKey = sanitizeFileKey(appId)
            File(context.cacheDir, "apks/$safeKey.apk.part").delete()
        }
        call.resolve()
    }

    @PluginMethod
    fun installApk(call: PluginCall) {
        val filePath = call.getString("filePath")?.trim().orEmpty()
        if (filePath.isEmpty()) {
            call.reject("filePath é obrigatório")
            return
        }

        val apkDir = File(context.cacheDir, "apks").canonicalFile
        val apkFile = File(filePath).canonicalFile
        if (!apkFile.path.startsWith(apkDir.path + File.separator) || !apkFile.exists()) {
            call.reject("APK inválido ou não encontrado no cache privado")
            return
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            !context.packageManager.canRequestPackageInstalls()
        ) {
            call.resolve(JSObject().apply { put("status", "permission_required") })
            return
        }

        val uri = FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            apkFile
        )

        val installIntent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(installIntent)

        call.resolve(JSObject().apply { put("status", "launched") })
    }

    @PluginMethod
    fun launchApp(call: PluginCall) {
        val packageId = call.getString("packageId")?.trim().orEmpty()
        if (packageId.isEmpty()) {
            call.reject("packageId é obrigatório")
            return
        }
        val launchIntent = context.packageManager.getLaunchIntentForPackage(packageId)
        if (launchIntent != null) {
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(launchIntent)
            call.resolve(JSObject().apply { put("launched", true) })
        } else {
            call.resolve(JSObject().apply { put("launched", false) })
        }
    }

    @PluginMethod
    fun uninstallApp(call: PluginCall) {
        val packageId = call.getString("packageId")?.trim().orEmpty()
        if (packageId.isEmpty()) {
            call.reject("packageId é obrigatório")
            return
        }
        val intent = Intent(Intent.ACTION_DELETE, Uri.parse("package:$packageId")).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        call.resolve()
    }

    override fun handleOnDestroy() {
        activeDownloads.values.forEach { it.cancel() }
        activeDownloads.clear()
        pluginScope.cancel()
        super.handleOnDestroy()
    }
}
