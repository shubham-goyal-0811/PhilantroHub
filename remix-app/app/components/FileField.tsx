import { useEffect, useMemo, useRef } from "react";

/** A file picker with a label, a note, a thumbnail and its own error. Styled by signup.css. */
export default function FileField<N extends string>({ name, label, note, accept, file, error, required, onPick }: {
    name: N;
    label: string;
    note: string;
    accept: string;
    file: File | null;
    error?: string;
    required?: boolean;
    onPick: (name: N, file: File | null) => void;
}) {
    const input = useRef<HTMLInputElement>(null);
    const id = `su-${name}`;
    // One object URL per chosen file, released when the file changes or the field unmounts.
    const preview = useMemo(() => (file && file.type.startsWith("image/") ? URL.createObjectURL(file) : null), [file]);
    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
    const size = file ? `${(file.size / 1024 / 1024).toFixed(file.size > 1024 * 1024 ? 1 : 2)} MB` : "";

    return (
        <div className={`ph-su-file ${file ? "has-file" : ""} ${error ? "has-error" : ""}`}>
            <div className="ph-su-file-text">
                <p className="ph-su-file-label" id={`${id}-label`}>
                    {label}{required ? "" : <span className="ph-su-optional"> (optional)</span>}
                </p>
                <p className="ph-su-file-note" id={`${id}-note`}>{note}</p>
                {file && (
                    <p className="ph-su-file-chosen">
                        {file.name} · {size}{" "}
                        <button type="button" className="ph-su-file-remove" onClick={() => onPick(name, null)}>Remove</button>
                    </p>
                )}
                {error && <p className="ph-su-err" id={`${id}-err`}>{error}</p>}
            </div>
            <div className="ph-su-file-pick">
                {preview && <img src={preview} alt="" />}
                <button
                    type="button"
                    id={id}
                    className="ph-btn ph-btn-alt"
                    aria-labelledby={`${id}-label`}
                    aria-describedby={`${id}-note${error ? ` ${id}-err` : ""}`}
                    onClick={() => input.current?.click()}
                >
                    {file ? "Replace" : "Choose file"}
                </button>
                <input
                    ref={input}
                    type="file"
                    accept={accept}
                    hidden
                    onChange={(e) => {
                        onPick(name, e.target.files?.[0] || null);
                        e.target.value = "";
                    }}
                />
            </div>
        </div>
    );
}
