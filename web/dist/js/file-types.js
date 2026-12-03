// Presentation metadata only. Preview availability still comes from the server.
const KINDS = {
  image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif', 'heic', 'heif', 'tif', 'tiff'],
  pdf: ['pdf'],
  video: ['mp4', 'mov', 'm4v', 'mkv', 'webm', 'avi', 'wmv', 'flv'],
  audio: ['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'opus', 'wma'],
  archive: ['zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz', 'zst'],
  code: [
    'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'json', 'go', 'py', 'java', 'c', 'h', 'cpp', 'hpp',
    'cs', 'rs', 'rb', 'php', 'sh', 'bash', 'zsh', 'sql', 'html', 'htm', 'css', 'scss',
    'yaml', 'yml', 'toml', 'xml', 'ini', 'conf', 'cfg', 'env', 'vue', 'svelte', 'swift',
    'kt', 'kts', 'lua', 'r', 'pl', 'dockerfile', 'makefile',
  ],
  doc: ['txt', 'log', 'md', 'rtf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'odt', 'ods', 'odp', 'pages', 'numbers', 'key'],
};

const BY_EXTENSION = new Map();
for (const [kind, extensions] of Object.entries(KINDS)) {
  for (const extension of extensions) BY_EXTENSION.set(extension, kind);
}

const LABELS = {
  image: 'Image',
  pdf: 'PDF',
  video: 'Video',
  audio: 'Audio',
  archive: 'Archive',
  code: 'Code',
  doc: 'Document',
  file: 'File',
};

export function describeFile(name = '') {
  const clean = String(name);
  const dot = clean.lastIndexOf('.');
  const extension = dot > -1 && dot < clean.length - 1 ? clean.slice(dot + 1).toLowerCase() : '';
  const kind = BY_EXTENSION.get(extension) || (BY_EXTENSION.get(clean.toLowerCase()) || 'file');
  return {
    kind,
    icon: kind,
    label: LABELS[kind],
    extension: extension ? extension.toUpperCase().slice(0, 12) : '',
  };
}
