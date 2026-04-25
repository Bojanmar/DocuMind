import type { DocumentItem } from "../api/client";

type Props = {
  documents: DocumentItem[];
  value: number[];
  onChange: (value: number[]) => void;
  multiple?: boolean;
  label: string;
};

export function DocumentSelect({ documents, value, onChange, multiple = true, label }: Props) {
  return (
    <label className="field">
      <span>{label}</span>
      <select
        multiple={multiple}
        value={value.map(String)}
        onChange={(event) => {
          const values = Array.from(event.currentTarget.selectedOptions).map((option) =>
            Number(option.value)
          );
          onChange(values);
        }}
      >
        {documents.map((document) => (
          <option key={document.id} value={document.id}>
            {document.filename} ({document.status})
          </option>
        ))}
      </select>
    </label>
  );
}
