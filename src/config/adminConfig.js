const getRequiredEnv = (key) => {
  const value = process.env[key]?.trim();

  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value;
};

export const getAdminEmail = () => getRequiredEnv("ADMIN_EMAIL");

export const getAdminPassword = () => getRequiredEnv("ADMIN_PASSWORD");
