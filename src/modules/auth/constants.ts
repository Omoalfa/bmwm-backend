import 'dotenv/config'; // this file is evaluated before ConfigModule loads .env

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set');
}

export const jwtConstants = {
  secret: process.env.JWT_SECRET,
  expiresIn: '1h', // token expiry
};
