const FILE_TYPE_LABELS: Record<string, string> = {
    pdf: 'PDF',
    doc: 'Word',
    docx: 'Word',
    xls: 'Excel',
    xlsx: 'Excel',
    xlsm: 'Excel',
    csv: 'CSV',
    png: 'Image',
    jpg: 'Image',
    jpeg: 'Image',
};

export function getFileTypeLabel(fileName: string) {
    const extension = fileName.split('.').pop()?.toLowerCase();
    if (!extension || extension === fileName.toLowerCase()) {
        return undefined;
    }
    return FILE_TYPE_LABELS[extension] ?? extension.toUpperCase();
}

const FILE_SIZE_UNITS = ['B', 'KB', 'MB', 'GB'];

export function formatFileSize(bytes: number) {
    let size = bytes;
    let unitIndex = 0;
    while (size >= 1024 && unitIndex < FILE_SIZE_UNITS.length - 1) {
        size /= 1024;
        unitIndex += 1;
    }
    const precision = unitIndex === 0 || size >= 10 ? 0 : 1;
    return `${size.toFixed(precision)} ${FILE_SIZE_UNITS[unitIndex]}`;
}
