import { useId } from "react";
import { providerNames } from "../../utils/storeSearch";

export function ProviderField({ value, onChange }) {
  const list = useId();
  return (
    <label className="block text-sm font-semibold text-ink">
      Đơn vị bảo hành *
      <input name="warrantyProvider" list={list} value={value} required minLength={2} maxLength={120}
        onChange={e => onChange(e.target.value)} placeholder="VD: CellphoneS, FPT Shop…"
        className="block w-full px-3 mt-1.5 mb-1 font-normal" />
      <datalist id={list}>{providerNames.map(name => <option key={name} value={name} />)}</datalist>
      <span className="text-xs text-muted font-normal">Nhập tên đơn vị nhận bảo hành ghi trên giấy. Bạn có thể nhập tên khác.</span>
    </label>
  );
}
