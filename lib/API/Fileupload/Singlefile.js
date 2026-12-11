import { apiFetch } from "@/lib/API/apiClient";

export const Uploadfile = async (file) => {
  const formData = new FormData();
  formData.append("Image", file);

  return apiFetch("/file/single", {
    method: "POST",
    body: formData,
    isFormData: true,
    fallbackData: null,
    logTag: "FileUpload API",
  });
};
