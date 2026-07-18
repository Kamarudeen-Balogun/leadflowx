import QRCode from "qrcode";

export interface QRCodeOptions {
  /** Size in pixels (width = height). Defaults to 512. */
  size?: number;
  /** Foreground (dark) color. Defaults to solid black. */
  dark?: string;
  /** Background (light) color. Defaults to white. */
  light?: string;
  /** Quiet-zone margin in modules. Defaults to 2. */
  margin?: number;
}

/**
 * Generate a QR code for a URL as a PNG data URL (base64).
 * Safe to use in <img src>, downloads, and printable posters.
 */
export async function generateQRCodeDataUrl(
  data: string,
  options: QRCodeOptions = {}
): Promise<string> {
  const { size = 512, dark = "#000000", light = "#FFFFFF", margin = 2 } = options;

  return QRCode.toDataURL(data, {
    width: size,
    margin,
    errorCorrectionLevel: "M",
    color: { dark, light },
  });
}

/**
 * Generate a QR code as an SVG string. Useful for crisp, scalable printing.
 */
export async function generateQRCodeSvg(
  data: string,
  options: QRCodeOptions = {}
): Promise<string> {
  const { dark = "#000000", light = "#FFFFFF", margin = 2 } = options;

  return QRCode.toString(data, {
    type: "svg",
    margin,
    errorCorrectionLevel: "M",
    color: { dark, light },
  });
}
