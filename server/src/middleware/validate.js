const AppError = require('../utils/AppError');

function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      }));
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid request data', details);
    }
    req.body = result.data;
    next();
  };
}

module.exports = validate;