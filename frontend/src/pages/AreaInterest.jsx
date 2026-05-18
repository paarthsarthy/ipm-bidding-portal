import React, { useEffect, useState } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../utils/api';

function SortableArea({ id, rank, name }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-3 bg-white border border-gray-200 rounded-lg px-4 py-3 cursor-grab active:cursor-grabbing shadow-sm"
      {...attributes}
      {...listeners}
    >
      <span className="text-gray-400 text-lg select-none">⠿</span>
      <span className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 text-sm font-bold flex items-center justify-center shrink-0">
        {rank}
      </span>
      <span className="text-gray-900 font-medium">{name}</span>
    </div>
  );
}

export default function AreaInterest() {
  const [areas, setAreas] = useState([]);
  const [phaseOpen, setPhaseOpen] = useState(false);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    Promise.all([
      api.get('/student/area-interest'),
      api.get('/student/dashboard'),
    ]).then(([aiRes, dashRes]) => {
      const allAreas = aiRes.data.areas;
      const saved = aiRes.data.responses;
      const phase = dashRes.data.phases.AREA_INTEREST;
      setPhaseOpen(phase?.is_open || false);
      setAlreadySubmitted(saved.length > 0 && !phase?.is_open);

      if (saved.length > 0) {
        const sorted = [...saved].sort((a, b) => a.rank - b.rank);
        setAreas(sorted.map((r) => ({ area_id: r.area_id, area_name: r.area.area_name })));
      } else {
        setAreas(allAreas);
      }
    }).catch(() => toast.error('Failed to load area interest form'))
      .finally(() => setLoading(false));
  }, []);

  function handleDragEnd(event) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setAreas((items) => {
      const oldIndex = items.findIndex((a) => a.area_id === active.id);
      const newIndex = items.findIndex((a) => a.area_id === over.id);
      return arrayMove(items, oldIndex, newIndex);
    });
  }

  async function handleSubmit() {
    if (areas.length === 0) return;
    setSaving(true);
    try {
      const rankings = areas.map((a, i) => ({ area_id: a.area_id, rank: i + 1 }));
      await api.post('/student/area-interest', { rankings });
      toast.success('Area interest rankings saved!');
      setAlreadySubmitted(true);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Layout><div className="text-center py-20 text-gray-500">Loading…</div></Layout>;

  return (
    <Layout>
      <div className="max-w-lg">
        <h1 className="text-2xl font-bold text-gray-900 mb-1">Area Interest Ranking</h1>
        <p className="text-gray-500 text-sm mb-4">
          Drag to rank all 9 areas from most preferred (1) to least preferred (9).
        </p>

        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6">
          <p className="text-amber-800 text-sm font-medium">
            ⚠️ Missing this form results in a 10-point penalty and tiebreaking disadvantage.
          </p>
        </div>

        {alreadySubmitted && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4">
            <p className="text-green-800 text-sm">
              ✓ You have already submitted. Rankings shown are read-only.
            </p>
          </div>
        )}

        {!phaseOpen && !alreadySubmitted && (
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 mb-4">
            <p className="text-gray-600 text-sm">Phase is currently closed.</p>
          </div>
        )}

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext
            items={areas.map((a) => a.area_id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-2">
              {areas.map((area, i) => (
                <SortableArea
                  key={area.area_id}
                  id={area.area_id}
                  rank={i + 1}
                  name={area.area_name}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>

        {phaseOpen && !alreadySubmitted && (
          <button
            className="btn-primary w-full mt-6"
            onClick={handleSubmit}
            disabled={saving || areas.length === 0}
          >
            {saving ? 'Saving…' : 'Submit Rankings'}
          </button>
        )}
      </div>
    </Layout>
  );
}
