
export const generateOtp = (length: number = 6): string => {
  let otp = '';
  for (let i = 0; i < length; i++) {
    otp += Math.floor(Math.random() * 10).toString();
  }
  return otp;
};

export const encodeOtpBase64 = (otp: string): string => {
  return Buffer.from(otp).toString('base64');
};

export const decodeOtpBase64 = (encodedOtp: string): string => {
  return Buffer.from(encodedOtp, 'base64').toString('ascii');
};
