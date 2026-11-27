import { stdin, stdout } from 'node:process';
export function startProtocol(onMessage: (message: unknown, emit: (message: unknown) => void) => Promise<unknown> | unknown) {
  let buffer = Buffer.alloc(0);
  stdin.on('data', async (chunk: Buffer) => { buffer = Buffer.concat([buffer, chunk]); while (buffer.length >= 4) { const length = buffer.readUInt32LE(0); if (buffer.length < length + 4) return; const body = buffer.subarray(4, length + 4).toString('utf8'); buffer = buffer.subarray(length + 4); try { const result = await onMessage(JSON.parse(body), writeMessage); writeMessage(result); } catch (error) { writeMessage({ type: 'error', error: error instanceof Error ? error.message : String(error) }); } } });
}
export function encodeMessage(message: unknown) { const body = Buffer.from(JSON.stringify(message)); const header = Buffer.alloc(4); header.writeUInt32LE(body.length, 0); return Buffer.concat([header, body]); }
export function writeMessage(message: unknown) { stdout.write(encodeMessage(message)); }
