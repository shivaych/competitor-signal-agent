export function isSheetsConfigured(): boolean {
  return (
    !!process.env.GOOGLE_SHEET_ID &&
    !!(process.env.GOOGLE_SERVICE_ACCOUNT_KEY || process.env.GOOGLE_SERVICE_ACCOUNT_JSON)
  );
}
