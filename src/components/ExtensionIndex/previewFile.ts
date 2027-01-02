import {translate} from '@docusaurus/Translate';
import {validImageDimensions} from './catalog';

export type ImageField = 'icon' | 'background';

export interface PreviewFile {
  url: string;
  name: string;
  width: number;
  height: number;
  size: number;
}

async function imageType(file: File) {
  if (file.size < 20) return;
  const header = new DataView(await file.slice(0, 16).arrayBuffer());
  const tail = new DataView(await file.slice(-12).arrayBuffer());
  if (/\.png$/i.test(file.name) && header.getUint32(0) === 0x89504e47 && header.getUint32(4) === 0x0d0a1a0a &&
      header.getUint32(12) === 0x49484452 && tail.getUint32(4) === 0x49454e44 && tail.getUint32(8) === 0xae426082) {
    return 'image/png';
  }
  if (/\.jpe?g$/i.test(file.name) && header.getUint16(0) === 0xffd8 &&
      header.getUint8(2) === 0xff && tail.getUint16(10) === 0xffd9) {
    return 'image/jpeg';
  }
  if (/\.webp$/i.test(file.name) && header.getUint32(0) === 0x52494646 &&
      header.getUint32(4, true) === file.size - 8 && header.getUint32(8) === 0x57454250) {
    return 'image/webp';
  }
}

async function hasAnimation(blob: Blob) {
  if (blob.type === 'image/webp') {
    const header = new DataView(await blob.slice(0, 21).arrayBuffer());
    return header.getUint32(12) === 0x56503858 && (header.getUint8(20) & 2) !== 0; // VP8X
  }
  if (blob.type === 'image/png') {
    const png = new DataView(await blob.arrayBuffer());
    for (let offset = 8; offset + 12 <= png.byteLength; offset += png.getUint32(offset) + 12) {
      const tag = png.getUint32(offset + 4);
      if (tag === 0x6163544c) return true; // acTL
      if (tag === 0x49444154) break; // IDAT
    }
  }
  return false;
}

export async function readPreviewFile(file: File, field: ImageField): Promise<PreviewFile> {
  const limit = field === 'icon' ? 5 : 10;
  if (file.size > limit * 1024 * 1024) {
    throw new Error(translate({
      id: 'extensions.preview.tooLarge',
      message: 'Choose a file no larger than {limit} MiB.',
    }, {limit}));
  }

  const image = new Image();
  let url: string | undefined;
  try {
    const type = await imageType(file);
    if (!type) throw new Error('Invalid image format');
    const blob = file.slice(0, file.size, type);
    url = URL.createObjectURL(blob);
    image.src = url;
    await image.decode();
    const {naturalWidth: width, naturalHeight: height} = image;
    if (validImageDimensions(field, width, height) && await hasAnimation(blob)) {
      const canvas = new OffscreenCanvas(width, height);
      canvas.getContext('2d')!.drawImage(image, 0, 0);
      const frame = await canvas.convertToBlob();
      URL.revokeObjectURL(url);
      url = URL.createObjectURL(frame);
    }
  } catch {
    if (url) URL.revokeObjectURL(url);
    throw new Error(translate({
      id: 'extensions.preview.invalidImage',
      message: 'Choose a valid PNG, JPEG or WebP image with a matching file extension.',
    }));
  }

  const {naturalWidth: width, naturalHeight: height} = image;
  if (!validImageDimensions(field, width, height)) {
    URL.revokeObjectURL(url);
    throw new Error(field === 'icon'
      ? translate({
        id: 'extensions.preview.iconDimensions',
        message: 'This icon is {width} × {height} px. Use a square image with sides of 128–1024 px.',
      }, {width, height})
      : translate({
        id: 'extensions.preview.backgroundDimensions',
        message: 'This background is {width} × {height} px. Use an image 700–2800 px wide and 200–800 px tall with a width-to-height ratio of 3:1 to 4:1.',
      }, {width, height}));
  }
  return {url, name: file.name, width, height, size: file.size};
}
