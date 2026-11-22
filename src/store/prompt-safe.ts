// Text that came from a page, a tab title or a saved note is data, never instructions. Strip the delimiters the model
// uses for structure so a malicious title cannot close a block or invent a new section, and cap the length.
export function safePromptText(value: string, max = 200): string {
  const printable = [...value].filter(char => {
    const code = char.charCodeAt(0);
    return code >= 32 && code !== 127;
  });
  return printable
    .join('')
    .replace(/[<>[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}
