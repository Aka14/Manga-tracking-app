const configuredApiUrl =
  import.meta.env.VITE_API_URL ||
  "https://api--manga-app-backend--cm5wkw9t9hmn.code.run/api/";

export const API_URL = configuredApiUrl.replace(/\/?$/, "/");
