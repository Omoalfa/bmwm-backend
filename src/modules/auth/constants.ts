export const jwtConstants = {
  secret: process.env.JWT_SECRET || 'supersecretkey', // use .env in production
  expiresIn: '1h', // token expiry
};
