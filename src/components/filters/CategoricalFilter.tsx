import {
  Badge,
  Button,
  Checkbox,
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  Popover,
  PopoverContent,
  PopoverTrigger,
  cn,
} from '@sqlrooms/ui';
import {Check, ChevronsUpDown, X} from 'lucide-react';
import {useMemo, useState} from 'react';

export interface CategoricalFilterProps {
  /**
   * Display name for the column
   */
  columnName: string;
  /**
   * All possible values for this column
   */
  values: string[];
  /**
   * Currently selected values (empty = all/no filter)
   */
  selected: string[];
  /**
   * Callback when selection changes
   */
  onChange: (selected: string[]) => void;
}

/**
 * A multi-select dropdown component for filtering by categorical column values.
 * Uses a searchable command menu pattern for better UX with many values.
 */
export function CategoricalFilter({
  columnName,
  values,
  selected,
  onChange,
}: CategoricalFilterProps) {
  const [open, setOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');

  // Format the display name (convert snake_case/camelCase to Title Case)
  const displayName = useMemo(() => {
    return columnName
      .replace(/_/g, ' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }, [columnName]);

  // Calculate selection summary for the trigger button
  const selectionSummary = useMemo(() => {
    if (selected.length === 0) {
      return 'All';
    }
    if (selected.length === 1) {
      return selected[0];
    }
    return `${selected.length} selected`;
  }, [selected]);

  const handleSelect = (value: string) => {
    if (selected.includes(value)) {
      onChange(selected.filter((v) => v !== value));
    } else {
      onChange([...selected, value]);
    }
  };

  const handleSelectAll = () => {
    onChange([...values]);
  };

  const handleClear = () => {
    onChange([]);
  };

  const isAllSelected = selected.length === values.length && values.length > 0;

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-muted-foreground text-xs font-medium">
        {displayName}
      </label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="h-8 w-full justify-between text-xs"
          >
            <span className="truncate">
              {selectionSummary}
            </span>
            <div className="flex items-center gap-1">
              {selected.length > 0 && (
                <Badge
                  variant="secondary"
                  className="h-4 rounded px-1 text-[10px]"
                >
                  {selected.length}
                </Badge>
              )}
              <ChevronsUpDown className="h-3 w-3 shrink-0 opacity-50" />
            </div>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[200px] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput
              placeholder={`Search ${displayName.toLowerCase()}...`}
              value={searchValue}
              onValueChange={setSearchValue}
              className="h-8 text-xs"
            />
            <CommandList>
              <CommandEmpty className="py-2 text-center text-xs">
                No values found.
              </CommandEmpty>
              <CommandGroup>
                {/* Quick action buttons */}
                <div className="flex gap-1 border-b px-2 py-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleSelectAll}
                    disabled={isAllSelected}
                    className="h-6 flex-1 text-[10px]"
                  >
                    Select All
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleClear}
                    disabled={selected.length === 0}
                    className="h-6 flex-1 text-[10px]"
                  >
                    Clear
                  </Button>
                </div>
                {/* Value list */}
                {values
                  .filter((value) =>
                    value.toLowerCase().includes(searchValue.toLowerCase())
                  )
                  .map((value) => {
                    const isSelected = selected.includes(value);
                    return (
                      <CommandItem
                        key={value}
                        value={value}
                        onSelect={() => handleSelect(value)}
                        className="flex cursor-pointer items-center gap-2 text-xs"
                      >
                        <Checkbox
                          checked={isSelected}
                          className="h-3.5 w-3.5"
                        />
                        <span
                          className={cn(
                            'flex-1 truncate',
                            value === '(Empty)' && 'italic text-muted-foreground'
                          )}
                        >
                          {value}
                        </span>
                        {isSelected && (
                          <Check className="h-3 w-3 text-primary" />
                        )}
                      </CommandItem>
                    );
                  })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {/* Show selected tags for quick removal when there are few selections */}
      {selected.length > 0 && selected.length <= 3 && (
        <div className="flex flex-wrap gap-1">
          {selected.map((value) => (
            <Badge
              key={value}
              variant="secondary"
              className="h-5 gap-1 px-1.5 text-[10px]"
            >
              <span className="max-w-[80px] truncate">{value}</span>
              <X
                className="h-2.5 w-2.5 cursor-pointer hover:text-destructive"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelect(value);
                }}
              />
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
