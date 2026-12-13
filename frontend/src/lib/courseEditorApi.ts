import api from "../api";

/** Course structure editing — available to ADMIN and TESTER. */
export const editorAPI = {
  listCourses: () => api.get("/editor/courses"),
  getCourse: (id: number) => api.get(`/editor/courses/${id}`),
  createSection: (courseId: number, data: { title: string; sortOrder?: number; price?: number }) =>
    api.post(`/editor/courses/${courseId}/sections`, data),
  updateSection: (id: number, data: { title?: string; sortOrder?: number; price?: number }) =>
    api.put(`/editor/sections/${id}`, data),
  deleteSection: (id: number) => api.delete(`/editor/sections/${id}`),
  reorderSections: (courseId: number, order: number[]) =>
    api.post(`/editor/courses/${courseId}/sections/reorder`, { order }),
  createTab: (sectionId: number, data: { title: string; sortOrder?: number }) =>
    api.post(`/editor/sections/${sectionId}/tabs`, data),
  updateTab: (id: number, data: { title?: string; sortOrder?: number }) =>
    api.put(`/editor/tabs/${id}`, data),
  deleteTab: (id: number) => api.delete(`/editor/tabs/${id}`),
  reorderTabs: (sectionId: number, order: number[]) =>
    api.post(`/editor/sections/${sectionId}/tabs/reorder`, { order }),
  moveTab: (tabId: number, sectionId: number, index?: number) =>
    api.post(`/editor/tabs/${tabId}/move`, { sectionId, index }),
  createContent: (tabId: number, data: any) =>
    api.post(`/editor/tabs/${tabId}/content`, data),
  updateContent: (id: number, data: any) => api.put(`/editor/content/${id}`, data),
  deleteContent: (id: number) => api.delete(`/editor/content/${id}`),
  reorderContent: (tabId: number, order: number[]) =>
    api.post(`/editor/tabs/${tabId}/content/reorder`, { order }),
  uploadFile: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return api.post("/editor/upload", formData, {
      headers: { "Content-Type": false as unknown as string },
    });
  },
  listUploads: () => api.get("/editor/uploads"),
};

export type CourseEditorAPI = typeof editorAPI;

/** Admins use editor API (includes reorder/move). Testers use editor API only. */
export function getCourseEditorAPI(_role?: string): CourseEditorAPI {
  return editorAPI;
}
