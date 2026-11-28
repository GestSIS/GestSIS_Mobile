import useAuth from "../store/useAuth.ts";
import axios, { type AxiosResponse, type AxiosError } from "axios";
import { jwtDecode } from "jwt-decode";
import { ref } from "vue";
import * as Sentry from "@sentry/vue";

const API_URL = import.meta.env.VITE_APP_API_ENDPOINT;
const AUTH_URL = import.meta.env.VITE_APP_AUTH_ENDPOINT;

const refreshTokenPromise = ref<Promise<string> | string>("");

const request = {
  _refreshToken: "",
  _refreshFailed: null,

  _accessTokenValidity: null as number | null,

  setTokens(accessToken: string, refreshToken: string) {
    const { exp, data } = jwtDecode<{ exp: number; data: { id: number } }>(accessToken);
    this._accessTokenValidity = exp;
    // Comme GestSIS_APP : uniquement l'id, pas de nom ni d'email
    Sentry.setUser({ id: data.id });
    this._refreshToken = refreshToken;
    axios.defaults.headers.common["Authorization"] = `Bearer ${accessToken}`;
  },

  clearTokens() {
    this._accessTokenValidity = null;
    this._refreshToken = "";
    refreshTokenPromise.value = "";
    delete axios.defaults.headers.common["Authorization"];
    Sentry.setUser(null);
  },

  setSisKey: (sis_key: string) => {
    axios.defaults.headers.common["Sis-Key"] = sis_key;
    // SIS concerné par les erreurs remontées à Bugsink
    Sentry.setTag("sis", sis_key || undefined);
  },

  api() {
    const api = axios.create({
      baseURL: API_URL,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });

    api.interceptors.request.use(async (req) => {
      // Token still valid: let the request through unchanged.
      if (Date.now() < (this._accessTokenValidity || 0) * 1000) {
        return req;
      }

      // Token expired. Only one refresh request is sent at a time;
      // concurrent requests await the same shared promise, which resolves
      // to the fresh access token.
      const auth = useAuth();

      if (refreshTokenPromise.value === "") {
        refreshTokenPromise.value = this.auth()
          .post("refresh-token", { token: this._refreshToken })
          .then(async (res) => {
            const response = res as unknown as {
              accessToken: string;
              refreshToken: string;
            };
            // Persister avant d'utiliser les nouveaux jetons : le refresh token
            // précédent n'est plus valable côté serveur, et le représenter (app
            // tuée avant l'écriture) serait pris pour un rejeu, qui révoque la
            // session.
            try {
              await auth.setTokens(response.accessToken, response.refreshToken, null);
            } catch (e: unknown) {
              // Ex. plus aucun SIS disponible sur mobile : session inutilisable,
              // l'utilisateur doit se reconnecter.
              auth.loginExpired();
              throw e;
            }
            this.setTokens(response.accessToken, response.refreshToken);
            return response.accessToken;
          });
      }

      let accessToken: string;
      try {
        accessToken = await refreshTokenPromise.value;
      } catch (e: unknown) {
        // Refresh failed (expired refresh token, network error, 5xx, ...).
        // Surface the error instead of falling through with no token.
        if ((e as { status?: number })?.status === 401) {
          auth.loginExpired();
        }
        return Promise.reject(e);
      } finally {
        // Clear once settled so the next expired request triggers a new
        // refresh. In-flight awaiters already hold the resolved promise.
        refreshTokenPromise.value = "";
      }

      // Apply the refreshed token to THIS request, then let it proceed.
      if (req.headers) {
        req.headers.Authorization = `Bearer ${accessToken}`;
      }
      return req;
    });

    api.interceptors.response.use(
      (response: AxiosResponse) => {
        // Use `in` rather than a truthy check so a falsy-but-valid payload
        // (false, 0, "", null) isn't discarded in favor of the envelope.
        return response.data && "data" in response.data ? response.data.data : response.data;
      },
      async (error: AxiosError) => {
        // A 401 here means the server rejected the token even though it
        // looked valid client-side (revocation, clock drift, ...). The
        // proactive refresh in the request interceptor won't catch this
        // since it only fires when the client-side expiry has passed.
        if (error.response?.status === 401) {
          const auth = useAuth();
          auth.loginExpired();
        }
        // Unwrap the backend's {message, errors?} body so callers reading
        // err.message/err.errors get it directly, instead of the raw Axios
        // error (whose .message is a generic "Request failed with status...").
        return Promise.reject(error.response?.data ?? error);
      },
    );

    return api;
  },

  auth: () => {
    const auth = axios.create({
      baseURL: AUTH_URL,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });

    auth.interceptors.response.use(
      function (response: AxiosResponse) {
        // Use `in` rather than a truthy check so a falsy-but-valid payload
        // (false, 0, "", null) isn't discarded in favor of the envelope.
        return response.data && "data" in response.data ? response.data.data : response.data;
      },
      function (error: AxiosError) {
        if (error.response?.status === 401) {
          return Promise.reject(error.response);
        }
        // Do something with response error
        return Promise.reject(error.response?.data);
      },
    );
    return auth;
  },

  // Same auth service, but carrying an explicit bearer token instead of the
  // session's default header — used for 2FA calls (preAuthToken) so they
  // never disturb the main session's Authorization header.
  authWithToken: (token: string) => {
    const auth = axios.create({
      baseURL: AUTH_URL,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    auth.interceptors.response.use(
      (response: AxiosResponse) => {
        return response.data && "data" in response.data ? response.data.data : response.data;
      },
      (error: AxiosError) => {
        // Statut joint au corps {message} : un 401 (preAuthToken expiré) se
        // distingue ainsi d'un code refusé (422).
        if (error.response) {
          return Promise.reject({
            ...(error.response.data as object),
            status: error.response.status,
          });
        }
        return Promise.reject(error);
      },
    );
    return auth;
  },
};

export default request;
