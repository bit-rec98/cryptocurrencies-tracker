/** Read-only HTTP client used by repositories to call upstream APIs. */
export interface IHttpClient {
  get<T>(url: string): Promise<T>;
}
