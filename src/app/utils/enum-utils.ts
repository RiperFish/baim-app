export function enumName(value: string | { name?: string } | null | undefined): string {
    return typeof value === 'object' && value !== null
        ? value.name ?? ''
        : (value as string) ?? '';
}
