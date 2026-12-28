export class ApiError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

export function notFound() {
  throw new ApiError(404, 'NOT_FOUND', 'Route not found.')
}

function publicError(error) {
  if (error instanceof ApiError) return error
  // Body parser errors may contain the original message. Only return fixed text.
  switch (error?.type) {
    case 'entity.parse.failed':
      return new ApiError(400, 'INVALID_JSON', 'Send a valid JSON object.')
    case 'entity.too.large':
      return new ApiError(413, 'BODY_TOO_LARGE', 'JSON body exceeds 128 KiB.')
    case 'charset.unsupported':
    case 'encoding.unsupported':
      return new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send uncompressed UTF-8 JSON.')
    default:
      return new ApiError(500, 'INTERNAL_ERROR', 'Unable to process the request.')
  }
}

export function handleError(error, _req, res, next) {
  if (res.headersSent) return next(error)
  const { status, code, message } = publicError(error)
  res.status(status).json({ status: 'error', error: { code, message } })
}
