import { useEffect, useMemo, useRef } from 'react';
import type { ResearchType } from '../../api/researchApi.ts';
import { formatDuration } from '../shared/formatDuration.ts';
import { Icon } from '../shared/Icon.tsx';
import { ProgressBar } from '../shared/ProgressBar.tsx';
import { ResearchIcon } from './ResearchIcon.tsx';
import type { ResearchState } from './researchState.ts';
import { arrangeTree, type ResearchNode } from './researchTree.ts';

/** In pixels. */
const NODE = { width: 196, height: 72 };
const GAP = { x: 48, y: 22 };

export interface ResearchTreeViewProps {
  types: ResearchType[];
  /** By the id of the research. */
  states: Map<string, ResearchState>;
  now: number;
  chosenId: string;
  onChoose: (id: string) => void;
}

/** All the research, with lines from each one to what it opens. */
export function ResearchTreeView({ types, states, now, chosenId, onChoose }: ResearchTreeViewProps) {
  const ids = types.map(({ id }) => id).join();
  // The types change with every answer of the server, but not where each one goes.
  const { nodes, links, columns, rows } = useMemo(() => arrangeTree(types), [ids]);
  const scroller = useRef<HTMLDivElement>(null);
  // On a phone, what is being studied can start out of sight.
  useEffect(() => {
    scroller.current!.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, []);
  const size = {
    width: columns * (NODE.width + GAP.x) - GAP.x,
    height: rows * (NODE.height + GAP.y) - GAP.y,
  };
  return (
    <div ref={scroller} className="tree-scroll">
      <div className="tree" style={size}>
        <svg aria-hidden="true" {...size}>
          {links.map(({ from, to }) => (
            <path
              key={`${from.type.id} ${to.type.id}`}
              className={states.get(from.type.id)?.kind === 'done' ? 'is-open' : undefined}
              d={drawLink(from, to)}
            />
          ))}
        </svg>
        {nodes.map((node) => {
          const { id, name, icon } = node.type;
          const state = states.get(id)!;
          const look = LOOKS[state.kind];
          return (
            <button
              key={id}
              type="button"
              className={`node is-${look.className}`}
              style={{ ...NODE, translate: `${leftOf(node)}px ${topOf(node)}px` }}
              aria-pressed={id === chosenId}
              onClick={() => onChoose(id)}
            >
              <ResearchIcon icon={icon} />
              <span>
                <strong>{name}</strong>
                <small>{state.kind === 'current' ? formatDuration((state.finishesAt - now) / 1000) : look.text}</small>
                {state.kind === 'current' && (
                  <ProgressBar
                    label={name}
                    max={state.totalSeconds}
                    value={state.totalSeconds - (state.finishesAt - now) / 1000}
                  />
                )}
              </span>
              {look.className === 'done' && <Icon name="check" />}
              {look.className === 'locked' && <Icon name="lock" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const LOOKS: Record<ResearchState['kind'], { className: 'done' | 'current' | 'open' | 'locked'; text: string }> = {
  done: { className: 'done', text: 'Researched' },
  current: { className: 'current', text: '' },
  ready: { className: 'open', text: 'Ready to study' },
  missingResources: { className: 'open', text: 'Not enough resources' },
  missingPeople: { className: 'open', text: 'Not enough people' },
  busyBuilding: { className: 'open', text: 'Building in use' },
  missingBuilding: { className: 'locked', text: 'Needs a building' },
  lowBuilding: { className: 'locked', text: 'Needs a better building' },
  missingResearch: { className: 'locked', text: 'Needs more research' },
};

const leftOf = ({ column }: ResearchNode) => column * (NODE.width + GAP.x);
const topOf = ({ row }: ResearchNode) => row * (NODE.height + GAP.y);

/** It turns just before the one it goes to, where there is never another node. */
function drawLink(from: ResearchNode, to: ResearchNode): string {
  const right = leftOf(to);
  return `M${leftOf(from) + NODE.width} ${topOf(from) + NODE.height / 2}H${right - GAP.x / 2}V${topOf(to) + NODE.height / 2}H${right}`;
}
