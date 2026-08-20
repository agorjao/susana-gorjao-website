// Express doesn't automatically catch errors thrown inside an `async`
// route handler — without this wrapper, a failed database query would
// hang the request instead of returning a proper error response.
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
