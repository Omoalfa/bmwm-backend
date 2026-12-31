import { randomInt } from 'crypto';

export const generateOtp = (length: number = 6): string =>
  randomInt(0, 10 ** length).toString().padStart(length, '0');

export const encodeOtpBase64 = (otp: string): string => {
  return Buffer.from(otp).toString('base64');
};

export const decodeOtpBase64 = (encodedOtp: string): string => {
  return Buffer.from(encodedOtp, 'base64').toString('ascii');
};
