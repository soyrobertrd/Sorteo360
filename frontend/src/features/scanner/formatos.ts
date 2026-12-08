export type Formato = 'qr_code' | 'code_128' | 'code_39' | 'ean_13' | 'pdf417'

/** Los códigos de una puerta de sorteo: el QR del gafete y los de barras de carnés y cédulas. */
export const FORMATOS_PUERTA: Formato[] = ['qr_code', 'code_128', 'code_39', 'ean_13', 'pdf417']
