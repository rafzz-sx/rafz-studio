import crypto from 'node:crypto';
import fs from 'node:fs';

export async function computeFileSha256(
  filePath: string,
  onProgress?: (percent: number, processedBytes: number, totalBytes: number) => void,
): Promise<{ sha256: string; fileSizeBytes: number }> {
  const stat = await fs.promises.stat(filePath);
  const totalBytes = stat.size;
  const hash = crypto.createHash('sha256');
  let processedBytes = 0;

  await new Promise<void>((resolve, reject) => {
    const stream = fs.createReadStream(filePath, { highWaterMark: 1024 * 1024 });
    stream.on('data', (chunk) => {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      hash.update(buffer);
      processedBytes += buffer.length;
      if (onProgress && totalBytes > 0) {
        onProgress((processedBytes / totalBytes) * 100, processedBytes, totalBytes);
      }
    });
    stream.on('end', resolve);
    stream.on('error', reject);
  });

  return {
    sha256: hash.digest('hex'),
    fileSizeBytes: totalBytes,
  };
}
