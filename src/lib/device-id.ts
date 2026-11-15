// Device identity sent with login, for the device limits session-manager
// enforces (via the users service):
//   x-device-fingerprint             a random id kept in localStorage, so the
//                                    browser counts as the same device across
//                                    browser updates and network changes
//   x-device-fingerprint-attributes  a few browser properties (JSON), which the
//                                    server uses to recognise the device if the
//                                    id is lost (storage cleared)
// Without these the server falls back to request headers alone, which can't
// tell two browsers of the same kind apart.

const DEVICE_ID_KEY = "kaizen_device_id";

const randomId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
};

const getDeviceId = (): string => {
  try {
    const stored = window.localStorage.getItem(DEVICE_ID_KEY);
    if (stored) return stored;
    const id = randomId();
    window.localStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch {
    // localStorage unavailable (blocked, private mode): the server falls back
    // to its own fingerprint.
    return "";
  }
};

const getAttributes = (): Record<string, string> => {
  const nav = navigator as Navigator & {
    userAgentData?: { platform?: string; mobile?: boolean };
    deviceMemory?: number;
  };
  const attributes: Record<string, string> = {
    user_agent: nav.userAgent || "",
    platform: nav.userAgentData?.platform || nav.platform || "",
    mobile: String(Boolean(nav.userAgentData?.mobile)),
    language: nav.language || "",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
    screen_resolution: window.screen ? `${window.screen.width}x${window.screen.height}` : "",
    hardware_concurrency: String(nav.hardwareConcurrency || ""),
    device_memory: String(nav.deviceMemory || ""),
  };
  return Object.fromEntries(Object.entries(attributes).filter(([, value]) => value !== ""));
};

/** Headers to send with the login request; empty outside the browser. */
export const getDeviceHeaders = (): Record<string, string> => {
  if (typeof window === "undefined" || typeof navigator === "undefined") return {};

  const headers: Record<string, string> = {};
  const deviceId = getDeviceId();
  if (deviceId) headers["x-device-fingerprint"] = deviceId;
  try {
    headers["x-device-fingerprint-attributes"] = JSON.stringify(getAttributes());
  } catch {
    // attributes are optional
  }
  return headers;
};
