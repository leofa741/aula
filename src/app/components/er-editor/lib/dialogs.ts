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

/** Pide un texto; devuelve null si se cancela. */
export async function askText(title: string, label: string, value = "", confirmText = "Crear") {
  const result = await base.fire({
    title, input: "text", inputLabel: label, inputValue: value,
    showCancelButton: true, confirmButtonText: confirmText, cancelButtonText: "Cancelar", reverseButtons: true,
    inputValidator: (v) => (!v.trim() ? "Escribe un nombre" : v.length > 120 ? "Máximo 120 caracteres" : undefined),
  });
  return result.isConfirmed ? String(result.value).trim() : null;
}

export const showError = (title: string, text: string) => base.fire({ title, text, icon: "error" });

export const showSuccess = (title: string, text?: string) =>
  base.fire({ title, text, icon: "success", timer: 2200, showConfirmButton: false });

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Pide un texto largo (por ejemplo un script SQL); devuelve null si se cancela. */
export async function askTextarea(title: string, label: string, placeholder = "") {
  const result = await base.fire({
    title, input: "textarea", inputLabel: label, inputPlaceholder: placeholder, width: 720,
    inputAttributes: { rows: "12", style: "font-family:ui-monospace,Consolas,monospace;font-size:12px" },
    showCancelButton: true, confirmButtonText: "Importar", cancelButtonText: "Cancelar", reverseButtons: true,
    inputValidator: (v) => (!v.trim() ? "Pega el script SQL" : undefined),
  });
  return result.isConfirmed ? String(result.value) : null;
}

/** Resultado de una operación con avisos opcionales. */
export const showInfo = (title: string, text: string, notes: string[] = []) =>
  base.fire({
    title, icon: notes.length ? "warning" : "success",
    html: `<p>${esc(text)}</p>${notes.length ? `<ul style="text-align:left;font-size:13px;margin-top:10px">${notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}`,
  });
