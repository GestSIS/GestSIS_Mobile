import * as Sentry from "@sentry/vue";
import { isAxiosError } from "axios";

/**
 * Remonte une erreur inattendue à Bugsink. Les coupures réseau (hors ligne, timeout) sont
 * normales sur le terrain : elles ne sont pas remontées.
 */
export const reportError = (error: unknown) => {
  if (isAxiosError(error) && !error.response) {
    return;
  }
  Sentry.captureException(error);
};
