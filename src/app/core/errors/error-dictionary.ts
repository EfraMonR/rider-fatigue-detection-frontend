export const ERROR_MESSAGES: Record<string, string> = {
  // Auth
  INVALID_CREDENTIALS:          'Email o contraseña incorrectos.',
  TOKEN_EXPIRED:                'Tu sesión expiró. Renovando...',
  REFRESH_TOKEN_INVALID:        'Tu sesión expiró. Por favor, vuelve a ingresar.',
  EMAIL_ALREADY_EXISTS:         'Este email ya está registrado.',
  WEAK_PASSWORD:                'La contraseña debe tener al menos 8 caracteres e incluir un carácter especial.',

  // ETL / Análisis
  COLUMN_SELECTION_REQUIRED:    'No pudimos identificar la columna de ritmo cardíaco. Selecciona la columna correcta.',
  NO_VALID_ROWS:                'El archivo no contiene datos de ritmo cardíaco válidos.',
  INVALID_BPM_RANGE:            'Algunos valores de ritmo cardíaco están fuera del rango fisiológico (30–220 BPM).',
  INVALID_FILE_FORMAT:          'El formato del archivo no es válido. Verifica que sea CSV o JSON.',
  INVALID_FILENAME:             'Nombre de archivo inválido.',
  UNSUPPORTED_MEDIA_TYPE:       'Formato de archivo no soportado. Usa CSV o JSON.',
  FILE_TOO_LARGE:               'Archivo demasiado grande para procesar en línea. Procésalo localmente desde la app.',

  // Procesamiento
  SESSION_NOT_FOUND:            'No se encontró la sesión de análisis.',
  MODEL_NOT_AVAILABLE:          'El servicio de análisis no está disponible. Inténtalo de nuevo en unos minutos.',

  // Perfil / Calibración
  INVALID_BPM_VALUE:            'El valor de BPM debe estar entre 30 y 220.',

  // Historial / Reportes
  REPORT_SIZE_EXCEEDED:         'El informe generado supera el tamaño máximo permitido.',
  NO_DATA_IN_RANGE:             'No hay registros en el rango de fechas seleccionado.',

  // Tags y contactos
  TAG_ALREADY_EXISTS:           'Esta etiqueta ya existe.',
  TAG_NOT_FOUND:                'Etiqueta no encontrada.',
  CONTACT_NOT_FOUND:            'Contacto no encontrado.',

  // Alertas
  NO_CONTACTS_FOUND:            'No tienes contactos de confianza guardados. Agrega uno en tu perfil.',
  ALERT_SERVICE_UNAVAILABLE:    'No se pudo enviar la alerta. Por favor, llama directamente a tu contacto.',

  // Red / Genérico
  NETWORK_ERROR:                'Sin conexión. Verifica tu internet e intenta de nuevo.',
  SERVER_UNAVAILABLE:           'El sistema está en modo seguro. Por favor, inténtalo más tarde.',
};

export function getErrorMessage(errorCode: string): string {
  return ERROR_MESSAGES[errorCode] ?? 'Ocurrió un error inesperado. Por favor, intenta de nuevo.';
}
