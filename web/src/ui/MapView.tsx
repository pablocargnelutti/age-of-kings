import { useEffect, useRef, useState } from 'react';
import { build, type Building, type BuildingType } from '../api/buildingApi.ts';
import type { CitiesSummary } from '../api/cityApi.ts';
import { type GameProblem, getGameProblem } from '../api/gameProblems.ts';
import type { MapOverview, MapSummary } from '../api/mapApi.ts';
import type { Placement } from '../map/buildings/BuildingPlacer.ts';
import { MapScene, type Selection } from '../map/MapScene.ts';
import type { MapAssets } from '../map/shared/mapAssets.ts';
import { BuildingWindow } from './buildings/BuildingWindow.tsx';
import { PlacementBar } from './buildings/PlacementBar.tsx';
import { useEconomy } from './cities/useEconomy.ts';
import { Hud } from './hud/Hud.tsx';
import type { HudGame } from './hud/hudTypes.ts';
import { CraftWindow } from './items/CraftWindow.tsx';
import { TilePanel } from './map/TilePanel.tsx';
import { ProgressPanel } from './progress/ProgressPanel.tsx';
import { ResearchWindow } from './research/ResearchWindow.tsx';
import { ResourceBar } from './resources/ResourceBar.tsx';
import { Icon } from './shared/Icon.tsx';
import { TrainingWindow } from './training/TrainingWindow.tsx';

export interface MapViewProps {
  map: MapSummary;
  overview: MapOverview;
  world: CitiesSummary;
  playerId: string;
  assets: MapAssets;
}

/** Places the 3D map on the page, with the interface on top of it. */
export function MapView({ map, overview, world, playerId, assets }: MapViewProps) {
  const container = useRef<HTMLDivElement>(null);
  const minimap = useRef<HTMLCanvasElement>(null);
  const scene = useRef<MapScene>(null);
  const [connected, setConnected] = useState(true);
  const [unsupported, setUnsupported] = useState(false);
  const [selection, setSelection] = useState<Selection>();
  const [placement, setPlacement] = useState<Placement>();
  const [buildProblem, setBuildProblem] = useState<GameProblem | 'noAnswer'>();
  /** The building whose research is open. */
  const [studyingAt, setStudyingAt] = useState<string>();
  /** The building where the player is choosing what to make. */
  const [craftingAt, setCraftingAt] = useState<string>();
  /** The building whose trainings are open. */
  const [trainingAt, setTrainingAt] = useState<string>();
  /** While the server answers, another click does not build again. */
  const isBuilding = useRef(false);
  const ownCity = world.cities.find((city) => city.playerId === playerId);
  const hasCity = ownCity !== undefined;
  /** The ones of the player, with what they build and demolish meanwhile. */
  const [buildings, setBuildings] = useState<Building[]>(ownCity?.buildings ?? []);
  const { economy, update, refresh } = useEconomy(hasCity);

  const confirmPlacement = async (confirmed: Placement) => {
    if (isBuilding.current) return;
    isBuilding.current = true;
    try {
      const building = await build(confirmed);
      scene.current?.addBuilding(building);
      scene.current?.stopPlacing();
      setBuildings((others) => [...others, building]);
      refresh();
    } catch (error) {
      console.error(error);
      setBuildProblem(getGameProblem(error) ?? 'noAnswer');
    } finally {
      isBuilding.current = false;
    }
  };

  useEffect(() => {
    try {
      const newScene = new MapScene({
        container: container.current!,
        minimap: minimap.current!,
        map,
        overview,
        world,
        playerId,
        assets,
        onConnectionChange: setConnected,
        onSelect: setSelection,
        onPlacementChange: (changed) => {
          setPlacement(changed);
          setBuildProblem(undefined);
        },
        onPlacementConfirm: (confirmed) => void confirmPlacement(confirmed),
      });
      scene.current = newScene;
      return () => {
        scene.current = null;
        newScene.dispose();
      };
    } catch (error) {
      console.error(error);
      setUnsupported(true);
    }
  }, [map, overview, world, playerId, assets]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      // An open popup has its own keys.
      if (document.querySelector('dialog[open]')) return;
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code === 'KeyQ') scene.current?.turn(1);
      if (event.code === 'KeyE') scene.current?.turn(-1);
      if (event.code === 'KeyH') scene.current?.goToOwnCity();
      if (event.code === 'KeyR') scene.current?.turnPlacement();
      if (event.code === 'Escape') scene.current?.stopPlacing();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  if (unsupported) {
    return (
      <main className="message">
        <p className="panel">This browser cannot show the map in 3D.</p>
      </main>
    );
  }

  const closeSelection = () => {
    setSelection(undefined);
    scene.current?.clearSelection();
  };

  const startPlacing = (type: BuildingType) => {
    setSelection(undefined);
    scene.current?.startPlacing(type);
  };

  const openBuilding = (buildingId: string) => {
    const building = buildings.find(({ id }) => id === buildingId);
    if (ownCity && building) setSelection({ building: { building, city: ownCity } });
  };

  const game: HudGame = { world, assets, economy, updateEconomy: update, startPlacing };

  return (
    <main>
      <div ref={container} className="map" />
      {economy && (
        <ResourceBar economy={economy} resources={world.resources} buildingTypes={world.buildingTypes} />
      )}
      <div className="notices" role="status">
        {!connected && <p className="panel">Connection lost. Trying again…</p>}
        {!hasCity && <p className="panel">This world is full, so you have no city yet. You can look around.</p>}
      </div>
      {economy && !placement && (
        <ProgressPanel economy={economy} buildings={buildings} world={world} onOpenBuilding={openBuilding} />
      )}
      {selection && 'tile' in selection && <TilePanel tile={selection.tile} onClose={closeSelection} />}
      {selection && 'building' in selection && (
        <BuildingWindow
          key={selection.building.building.id}
          {...selection.building}
          game={game}
          canDemolish={
            selection.building.city.playerId === playerId && selection.building.building.type !== world.firstBuilding
          }
          onOpenResearch={() => setStudyingAt(selection.building.building.id)}
          onOpenCrafting={() => setCraftingAt(selection.building.building.id)}
          onOpenTraining={() => setTrainingAt(selection.building.building.id)}
          onDemolished={() => {
            refresh();
            const { id } = selection.building.building;
            scene.current?.removeBuilding(id);
            setBuildings((others) => others.filter((other) => other.id !== id));
            closeSelection();
          }}
          onClose={closeSelection}
        />
      )}
      {placement && (
        <PlacementBar
          placement={placement}
          buildingTypes={world.buildingTypes}
          problem={buildProblem ?? placement.problem}
          onTurn={() => scene.current?.turnPlacement()}
          onConfirm={() => void confirmPlacement(placement)}
          onCancel={() => scene.current?.stopPlacing()}
        />
      )}
      {hasCity && !placement && <Hud game={game} />}
      {studyingAt !== undefined && (
        <ResearchWindow game={game} buildingId={studyingAt} onClose={() => setStudyingAt(undefined)} />
      )}
      {craftingAt !== undefined && (
        <CraftWindow game={game} buildingId={craftingAt} onClose={() => setCraftingAt(undefined)} />
      )}
      {trainingAt !== undefined && (
        <TrainingWindow game={game} buildingId={trainingAt} onClose={() => setTrainingAt(undefined)} />
      )}
      <div className="navigation">
        <button type="button" title="Turn (Q)" aria-label="Turn clockwise" onClick={() => scene.current?.turn(1)}>
          <Icon name="turnRight" />
        </button>
        <button
          type="button"
          title="Turn (E)"
          aria-label="Turn counterclockwise"
          onClick={() => scene.current?.turn(-1)}
        >
          <Icon name="turnLeft" />
        </button>
        {hasCity && (
          <button type="button" title="My city (H)" aria-label="Go to my city" onClick={() => scene.current?.goToOwnCity()}>
            <Icon name="home" />
          </button>
        )}
        <div className="minimap">
          <h1>{map.name}</h1>
          <canvas ref={minimap} aria-label="Minimap" />
        </div>
      </div>
    </main>
  );
}
