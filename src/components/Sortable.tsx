import type { ReactNode } from 'react';
import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

type HandleProps = React.HTMLAttributes<HTMLButtonElement>;

const Item = ({ id, children }: { id: string; children: (handle: HandleProps) => ReactNode }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform ? { ...transform, x: 0, scaleX: 1, scaleY: 1 } : null),
        transition,
        zIndex: isDragging ? 20 : undefined,
        position: 'relative',
        opacity: isDragging ? 0.92 : 1,
      }}
      className={isDragging ? 'scale-[1.02] drop-shadow-xl' : undefined}
    >
      {children({ ...attributes, ...listeners } as HandleProps)}
    </div>
  );
};

/** Llista reordenable arrossegant la nansa (funciona amb ratolí, tacte i teclat) */
export function SortableList<T extends { id: string }>({
  items,
  onReorder,
  render,
  className,
}: {
  items: T[];
  onReorder: (ids: string[]) => void;
  render: (item: T, handle: HandleProps) => ReactNode;
  className?: string;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const ids = items.map((i) => i.id);
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    onReorder(arrayMove(ids, from, to));
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <div className={className}>
          {items.map((it) => (
            <Item key={it.id} id={it.id}>
              {(h) => render(it, h)}
            </Item>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
