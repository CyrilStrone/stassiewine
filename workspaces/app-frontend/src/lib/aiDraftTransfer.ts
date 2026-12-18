/**
 * Фото, выбранные для AI-распознавания, нельзя положить в sessionStorage как JSON.
 * Храним их в памяти SPA между переходом /import -> /wines/new: роутер переходит
 * без перезагрузки страницы, поэтому файлы доступны и попадают в форму создания.
 */
let pendingAiPhotos: File[] = [];

export function setPendingAiPhotos(files: File[]): void {
  pendingAiPhotos = [...files];
}

export function getPendingAiPhotos(): File[] {
  return [...pendingAiPhotos];
}

export function clearPendingAiPhotos(): void {
  pendingAiPhotos = [];
}
