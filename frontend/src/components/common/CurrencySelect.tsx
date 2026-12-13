import { SearchSelect } from "@/components/ui/search-select";
import { CURRENCIES, type CurrencyCode } from "@/lib/billSplitter";

const options = Object.values(CURRENCIES).map(({ code, label }) => ({
  id: code,
  label: `${code} · ${label}`,
  shortLabel: code,
}));

export function CurrencySelect({ value, onChange }: {
  value: CurrencyCode;
  onChange: (currency: CurrencyCode) => void;
}) {
  return (
    <SearchSelect
      label="Currency"
      value={value}
      options={options}
      onChange={onChange}
      className="w-24 shrink-0 px-2 text-xs"
    />
  );
}
