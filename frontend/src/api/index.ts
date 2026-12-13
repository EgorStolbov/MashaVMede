import axios from "axios";
import { getDeviceId } from "../lib/deviceId";

const base = import.meta.env.BASE_URL || "/";

const api = axios.create({
  baseURL: `${base}api`,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("pomogator:token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  config.headers["X-Device-Id"] = getDeviceId();
  // Default Content-Type: application/json breaks multipart uploads — let the browser set boundary.
  if (typeof FormData !== "undefined" && config.data instanceof FormData) {
    if (typeof config.headers.set === "function") {
      config.headers.set("Content-Type", false);
    } else {
      delete (config.headers as Record<string, unknown>)["Content-Type"];
    }
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      const url = String(err.config?.url || "");
      // Login / password forms handle their own errors — do not bounce the page.
      if (
        url.includes("/auth/change-password") ||
        url.includes("/auth/login") ||
        url.includes("/auth/register")
      ) {
        return Promise.reject(err);
      }
      localStorage.removeItem("pomogator:token");
      localStorage.removeItem("pomogator:user");

      const loginPath = `${base}login`.replace(/\/{2,}/g, "/");
      const registerPath = `${base}register`.replace(/\/{2,}/g, "/");
      const path = window.location.pathname;

      // Public browsing (demo topics, catalog) must not be forced to login.
      // Progress and /auth/me often 401 for guests / stale tokens.
      const forgotPath = `${base}forgot-password`.replace(/\/{2,}/g, "/");
      const resetPath = `${base}reset-password`.replace(/\/{2,}/g, "/");
      const skipRedirect =
        url.includes("/progress") ||
        url.includes("/auth/me") ||
        url.includes("/auth/forgot-password") ||
        url.includes("/auth/reset-password") ||
        path === "/" ||
        path === loginPath ||
        path === registerPath ||
        path === forgotPath ||
        path.startsWith(resetPath) ||
        path.startsWith("/course") ||
        path === "/catalog" ||
        path.startsWith("/catalog/subject") ||
        path.startsWith("/verify-email");

      if (!skipRedirect && path !== loginPath && path !== registerPath) {
        window.location.href = loginPath;
      }
    }
    return Promise.reject(err);
  }
);

export default api;

// Auth API
export const authAPI = {
  register: (
    username: string,
    email: string,
    password: string,
    consent?: { consentAccepted: boolean; consentVersion: string }
  ) =>
    api.post("/auth/register", {
      username,
      email,
      password,
      deviceId: getDeviceId(),
      consentAccepted: consent?.consentAccepted,
      consentVersion: consent?.consentVersion,
    }),
  login: (username: string, password: string) =>
    api.post("/auth/login", { username, password, deviceId: getDeviceId() }),
  me: () => api.get("/auth/me"),
  verifyEmail: (token: string) => api.get("/auth/verify-email", { params: { token } }),
  resendVerification: (email: string) => api.post("/auth/resend-verification", { email }),
  changePassword: (currentPassword: string, newPassword: string, confirmPassword: string) =>
    api.post("/auth/change-password", { currentPassword, newPassword, confirmPassword }),
  forgotPassword: (email: string) => api.post("/auth/forgot-password", { email }),
  resetPassword: (token: string, password: string, confirmPassword: string) =>
    api.post("/auth/reset-password", { token, password, confirmPassword }),
  deleteAccount: (password: string) => api.delete("/auth/me", { data: { password } }),
};

// Courses API
export const coursesAPI = {
  list: () => api.get("/courses"),
  my: () => api.get("/courses/my"),
  subjects: () => api.get("/courses/subjects"),
  subjectModules: (slug: string, studyYear?: number) =>
    api.get(`/courses/subjects/${slug}/modules`, {
      params: studyYear != null ? { studyYear } : {},
    }),
  get: (slug: string) => api.get(`/courses/${slug}`),
  getTab: (slug: string, sectionId: number, tabId: number) =>
    api.get(`/courses/${slug}/sections/${sectionId}/tabs/${tabId}`),
  search: (slug: string, q: string) =>
    api.get(`/courses/${slug}/search`, { params: { q } }),
};

export const paymentsAPI = {
  create: (
    payload: { courseId?: number; sectionId?: number },
    offer?: { offerAccepted: boolean; offerVersion: string }
  ) =>
    api.post("/payments/create", {
      ...payload,
      offerAccepted: offer?.offerAccepted,
      offerVersion: offer?.offerVersion,
    }),
  buyWithPoints: (
    payload: { courseId?: number; sectionId?: number },
    offer?: { offerAccepted: boolean; offerVersion: string }
  ) =>
    api.post("/payments/buy-with-points", {
      ...payload,
      offerAccepted: offer?.offerAccepted,
      offerVersion: offer?.offerVersion,
    }),
  confirm: (payload: { paymentId?: number; courseId?: number; sectionId?: number }) =>
    api.post("/payments/confirm", payload),
};

// Admin API
export const adminAPI = {
  listSubjects: () => api.get("/admin/subjects"),
  createSubject: (data: { slug?: string; name: string; description?: string; sortOrder?: number }) =>
    api.post("/admin/subjects", data),
  updateSubject: (id: number, data: any) => api.put(`/admin/subjects/${id}`, data),
  deleteSubject: (id: number) => api.delete(`/admin/subjects/${id}`),
  listCourses: (page = 1, limit = 20, search = "", subject = "", studyYear?: number | "") =>
    api.get("/admin/courses", {
      params: {
        page,
        limit,
        search,
        subject,
        ...(studyYear !== undefined && studyYear !== "" ? { studyYear } : {}),
      },
    }),
  getCourse: (id: number) => api.get(`/admin/courses/${id}`),
  createCourse: (data: any) => api.post("/admin/courses", data),
  updateCourse: (id: number, data: any) => api.put(`/admin/courses/${id}`, data),
  deleteCourse: (id: number) => api.delete(`/admin/courses/${id}`),
  createSection: (courseId: number, data: any) =>
    api.post(`/admin/courses/${courseId}/sections`, data),
  updateSection: (id: number, data: any) => api.put(`/admin/sections/${id}`, data),
  deleteSection: (id: number) => api.delete(`/admin/sections/${id}`),
  createTab: (sectionId: number, data: any) =>
    api.post(`/admin/sections/${sectionId}/tabs`, data),
  updateTab: (id: number, data: any) => api.put(`/admin/tabs/${id}`, data),
  deleteTab: (id: number) => api.delete(`/admin/tabs/${id}`),
  createContent: (tabId: number, data: any) =>
    api.post(`/admin/tabs/${tabId}/content`, data),
  updateContent: (id: number, data: any) => api.put(`/admin/content/${id}`, data),
  deleteContent: (id: number) => api.delete(`/admin/content/${id}`),
  uploadFile: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return api.post("/admin/upload", formData, {
      headers: { "Content-Type": false as unknown as string },
    });
  },
  listUploads: () => api.get("/admin/uploads"),
  listUsers: (page = 1, limit = 20, search = "") =>
    api.get("/admin/users", { params: { page, limit, search } }),
  listAccessGrants: (status: "active" | "expired" | "all" = "active", search = "") =>
    api.get("/admin/access-grants", { params: { status, search } }),
  getUser: (id: number) => api.get(`/admin/users/${id}`),
  deleteUser: (id: number) => api.delete(`/admin/users/${id}`),
  grantCourse: (
    userId: number,
    courseId: number,
    expiresAt?: string,
    opts?: { recordPurchase?: boolean; amount?: number; note?: string }
  ) =>
    api.post(`/admin/users/${userId}/grant`, {
      courseId,
      expiresAt,
      recordPurchase: opts?.recordPurchase,
      amount: opts?.amount,
      note: opts?.note,
    }),
  revokeCourse: (userId: number, courseId: number) =>
    api.delete(`/admin/users/${userId}/grant/${courseId}`),
  grantSection: (
    userId: number,
    sectionId: number,
    expiresAt?: string,
    opts?: { recordPurchase?: boolean; amount?: number; note?: string }
  ) =>
    api.post(`/admin/users/${userId}/section-grant`, {
      sectionId,
      expiresAt,
      recordPurchase: opts?.recordPurchase,
      amount: opts?.amount,
      note: opts?.note,
    }),
  revokeSection: (userId: number, sectionId: number) =>
    api.delete(`/admin/users/${userId}/section-grant/${sectionId}`),
  updateUserRole: (userId: number, role: "USER" | "ADMIN" | "TESTER") =>
    api.patch(`/admin/users/${userId}/role`, { role }),
  updateUserMaxDevices: (userId: number, maxDevices: number | null) =>
    api.patch(`/admin/users/${userId}/max-devices`, { maxDevices }),
  adjustUserPoints: (userId: number, delta: number, note?: string) =>
    api.patch(`/admin/users/${userId}/points`, { delta, note }),
  listPointTransactions: (userId: number, limit = 30) =>
    api.get(`/admin/users/${userId}/point-transactions`, { params: { limit } }),
  lookupReferral: (code: string) =>
    api.get("/admin/referrals/lookup", { params: { code } }),
  redeemReferral: (code: string, buyerId: number, note?: string) =>
    api.post("/admin/referrals/redeem", { code, buyerId, note }),
  listRecentReferrals: (limit = 30) =>
    api.get("/admin/referrals/recent", { params: { limit } }),
  getTesterAccess: (userId: number) => api.get(`/admin/users/${userId}/tester-access`),
  saveTesterAccess: (userId: number, tabIds: number[]) =>
    api.put(`/admin/users/${userId}/tester-access`, { tabIds }),
  grantSectionAccess: (userId: number, sectionId: number) =>
    api.post(`/admin/users/${userId}/section-access`, { sectionId }),
  revokeSectionAccess: (userId: number, sectionId: number) =>
    api.delete(`/admin/users/${userId}/section-access/${sectionId}`),
  grantAllPublished: () => api.post("/admin/grants/all-published"),
  getStats: () => api.get("/admin/stats"),
  listSupportTickets: (page = 1, limit = 20, status?: string, search = "") =>
    api.get("/admin/support/tickets", { params: { page, limit, status, search } }),
  getSupportTicket: (id: number) => api.get(`/admin/support/tickets/${id}`),
  replySupportTicket: (id: number, body: string) =>
    api.post(`/admin/support/tickets/${id}/messages`, { body }),
  updateSupportTicket: (id: number, status: "OPEN" | "CLOSED") =>
    api.patch(`/admin/support/tickets/${id}`, { status }),
};

// Support API
export const supportAPI = {
  listTickets: (page = 1, limit = 20) =>
    api.get("/support/tickets", { params: { page, limit } }),
  createTicket: (
    subject: string,
    body: string,
    consent?: { consentAccepted: boolean; consentVersion: string }
  ) =>
    api.post("/support/tickets", {
      subject,
      body,
      consentAccepted: consent?.consentAccepted,
      consentVersion: consent?.consentVersion,
    }),
  getTicket: (id: number) => api.get(`/support/tickets/${id}`),
  replyTicket: (id: number, body: string) =>
    api.post(`/support/tickets/${id}/messages`, { body }),
};

// Progress API
export const progressAPI = {
  markViewed: (tabId: number) => api.post("/progress/viewed", { tabId }),
  saveQuiz: (contentId: number, type: string, score: number, total: number) =>
    api.post("/progress/quiz", { contentId, type, score, total }),
  getCourseProgress: (courseId: number) => api.get(`/progress/course/${courseId}`),
  getMyProgress: () => api.get("/progress/my"),
};
