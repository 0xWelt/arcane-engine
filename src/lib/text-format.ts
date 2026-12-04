/** Bytes the CLI writes for `--format text`. */
export function textFormat(plainText: string): string {
  return plainText.endsWith('\n') ? plainText : `${plainText}\n`;
}
