package com.rafz.studio

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Triggered by Android right after com.rafz.studio finishes updating itself.
 * Attempts to bring Rafz Studio back to the foreground automatically.
 */
class SelfUpdateReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action != Intent.ACTION_MY_PACKAGE_REPLACED) return
        try {
            val launchIntent = context.packageManager
                .getLaunchIntentForPackage(context.packageName)
                ?.apply {
                    addFlags(
                        Intent.FLAG_ACTIVITY_NEW_TASK or
                            Intent.FLAG_ACTIVITY_CLEAR_TOP or
                            Intent.FLAG_ACTIVITY_SINGLE_TOP
                    )
                }
            if (launchIntent != null) {
                context.startActivity(launchIntent)
            }
        } catch (_: Exception) {
            // Android 14+ may restrict background activity launches on some OEMs;
            // in that case the user can tap "Abrir" directly on the installer screen.
        }
    }
}
