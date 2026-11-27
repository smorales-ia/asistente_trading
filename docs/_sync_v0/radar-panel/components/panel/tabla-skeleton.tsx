import { Skeleton } from '@/components/ui/skeleton'

export function TablaSkeleton({ tarjetas = false }: { tarjetas?: boolean }) {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Cargando">
      {tarjetas ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : (
        <Skeleton className="h-20 rounded-xl" />
      )}
      <div className="flex flex-col gap-2 rounded-xl border bg-card p-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-8" />
        ))}
      </div>
    </div>
  )
}
