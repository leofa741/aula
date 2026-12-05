import Swal from "sweetalert2";

// heightAuto: false evita que SweetAlert2 altere la altura de la página y deforme el lienzo
const base = Swal.mixin({ heightAuto: false, confirmButtonColor: "#0ea5e9", cancelButtonColor: "#64748b" });

export async function askConfirm(title: string, text: string, confirmText = "Sí, continuar") {
  const result = await base.fire({
    title, text, icon: "warning",
    showCancelButton: true, confirmButtonText: confirmText, cancelButtonText: "Cancelar", reverseButtons: true,
  });
  return result.isConfirmed;
}

export const showError = (title: string, text: string) => base.fire({ title, text, icon: "error" });

export const showSuccess = (title: string, text?: string) =>
  base.fire({ title, text, icon: "success", timer: 2200, showConfirmButton: false });
