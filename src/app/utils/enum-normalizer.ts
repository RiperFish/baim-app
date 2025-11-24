export function normalizeEnumIn<T extends string>(
    value: T | null | undefined,
    direction: 'in' | 'out'
): T | null {
    if (!value) return null;
    if (typeof value !== 'string') return value;
    return direction === 'out' ? (value.toUpperCase() as T) : (value.toLowerCase() as T);
}