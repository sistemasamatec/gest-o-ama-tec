import React from "react";
import { Camera, Trash2, Plus } from "lucide-react";

interface TextAreaFieldProps {
  label: string;
  placeholder: string;
  value?: any;
  error?: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  rows?: number;
}

export function TextAreaField({
  label,
  placeholder,
  value,
  error,
  onChange,
  onBlur,
  rows = 3,
}: TextAreaFieldProps) {
  return (
    <div className="space-y-1">
      <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
        {label}
      </label>
      <textarea
        placeholder={placeholder}
        value={value !== undefined ? value : ""}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        rows={rows}
        className={`w-full bg-slate-50 dark:bg-slate-900/50 border ${error ? "border-red-500" : "border-slate-100 dark:border-slate-700"} rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-brand-accent/50 dark:focus:border-brand-accent/50 transition-all placeholder:text-slate-300 dark:placeholder:text-slate-600 resize-none`}
      />
      {error && <p className="text-[10px] text-red-500 font-bold">{error}</p>}
    </div>
  );
}

interface InputFieldProps {
  label: string;
  placeholder?: string;
  type?: string;
  value?: any;
  error?: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  required?: boolean;
  disabled?: boolean;
  list?: string;
  autoComplete?: string;
}

export function InputField({
  label,
  placeholder,
  type = "text",
  value,
  error,
  onChange,
  onBlur,
  required,
  disabled,
  list,
  autoComplete,
}: InputFieldProps) {
  return (
    <div className="space-y-1">
      <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase transition-colors">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <input
        type={type}
        placeholder={placeholder}
        value={value !== undefined ? value : ""}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        disabled={disabled}
        list={list}
        autoComplete={autoComplete}
        className={`w-full bg-slate-50 dark:bg-slate-900/50 border ${error ? "border-red-500" : "border-slate-100 dark:border-slate-700"} rounded-xl p-3 text-sm text-slate-700 dark:text-slate-300 outline-none focus:border-brand-accent/50 dark:focus:border-brand-accent/50 transition-all placeholder:text-slate-300 dark:placeholder:text-slate-600 ${disabled ? "opacity-60 cursor-not-allowed bg-slate-100 dark:bg-slate-800/60" : ""}`}
      />
      {error && <p className="text-[10px] text-red-500 font-bold">{error}</p>}
    </div>
  );
}

interface MultiImageUploadProps {
  label?: string;
  images: string[];
  onChange: (images: string[]) => void;
}

const compressImageToBase64 = (file: File, maxWidth = 1024, maxHeight = 1024): Promise<string> => {
  return new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedBase64 = canvas.toDataURL("image/jpeg", 0.7);
          resolve(compressedBase64);
        } else {
          resolve(event.target?.result as string);
        }
      };
      img.onerror = () => {
        resolve(event.target?.result as string);
      };
    };
    reader.onerror = () => {
      resolve("");
    };
  });
};

export function MultiImageUpload({
  label = "Imagens",
  images = [],
  onChange,
}: MultiImageUploadProps) {
  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const promises = Array.from(files).map((file) => compressImageToBase64(file));

    Promise.all(promises).then((newImages) => {
      const filtered = newImages.filter(Boolean);
      onChange([...images, ...filtered]);
    });
  };

  const removeImage = (index: number) => {
    onChange(images.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-2">
      <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
        {label}
      </label>
      <div className="flex flex-wrap gap-4">
        {images.map((img, index) => (
          <div
            key={index}
            className="w-20 h-20 relative group bg-slate-100 dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden transition-colors"
          >
            <img src={img} alt="" className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => removeImage(index)}
              className="absolute inset-0 bg-black/50 text-white/0 group-hover:text-white/100 flex items-center justify-center transition-all cursor-pointer hover:bg-red-500/80"
              title="Remover imagem"
            >
              <Trash2 size={20} />
            </button>
          </div>
        ))}
        <label className="w-20 h-20 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 border-2 border-dashed border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600 rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-colors text-slate-400 hover:text-slate-500">
          <Plus size={20} />
          <span className="text-[10px] font-bold mt-1">Adicionar</span>
          <input
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={handleUpload}
          />
        </label>
      </div>
    </div>
  );
}
