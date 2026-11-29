import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useBlocker, useNavigate } from '@tanstack/react-router';
import {
  ArrowDownToLine,
  Check,
  ImagePlus,
  LoaderCircle,
  Plus,
  Redo2,
  RefreshCcw,
  Save,
  SlidersHorizontal,
  Trash2,
  Type,
  ScanEye,
  Undo2,
} from 'lucide-react';
import type { Project, TierItem } from '@/core/schema';
import { POOL_ID } from '@/core/schema';
import { countRanked, ITEM_COLORS, TIER_COLORS } from '@/core/project';
import { projects, getFiles } from '@/app/services';
import { importImages } from '@/features/assets/import-images';
import { useAssetUrls } from '@/features/assets/use-asset-urls';
import { projectFilename } from '@/services/project-files/filename';
import { measureBoardLayout } from '@/services/image-export/board-layout';
import { assetIdsForItems } from '@/core/assets';
import { retainEditorAssets } from '@/services/storage/asset-lifetime';
import { subscribeToDataCleared } from '@/services/storage/data-sync';
import { SaveConflictError } from '@/services/storage/project-repository';
import { hasPendingOperations, trackOperation, waitForOperations } from '@/services/operations';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useNotice } from '@/components/ui/notice';
import { ThemeToggle } from '@/components/ui/theme-controls';
import { SidebarToggle } from '@/components/ui/sidebar-toggle';
import { flushEditor, markEditorConflict, useEditorStore } from '../editor-store';
import { TierBoard } from './tier-board';
import { ItemShapePicker } from './item-shape-picker';
import { CustomizationPanel } from './customization-panel';
import type { Appearance } from '@/core/appearance';
import { ExportPreview } from './export-preview';
import { EditorActionsMenu } from './editor-actions-menu';
import { useTranslation } from '@/app/language';

const COMPACT_EDITOR_WIDTH = 700;

function focusEditorActions(page: HTMLDivElement | null) {
  const target =
    page?.querySelector<HTMLButtonElement>('[data-editor-action-anchor]:not(:disabled)') ??
    page?.querySelector<HTMLButtonElement>('.editor-export-actions > button:not(:disabled)');
  target?.focus();
}

export function ProjectEditor({ initialProject }: { initialProject: Project }) {
  const t = useTranslation();
  const navigate = useNavigate();
  const history = useEditorStore((state) => state.history);
  const execute = useEditorStore((state) => state.execute);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const saveStatus = useEditorStore((state) => state.saveStatus);
  const saveError = useEditorStore((state) => state.error);
  const conflict = useEditorStore((state) => state.conflict);
  const [dataCleared, setDataCleared] = useState(false);
  const document = history?.document.id === initialProject.id ? history.document : initialProject;
  const [appearancePreview, setAppearancePreview] = useState<Appearance | null>(null);
  const project = appearancePreview ? { ...document, appearance: appearancePreview } : document;
  const rankedCount = countRanked(project);
  const itemCount = Object.keys(project.items).length;
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [assetRevision, setAssetRevision] = useState(0);
  const urls = useAssetUrls(project.id, assetRevision, assetIdsForItems(project));
  const [busy, setBusy] = useState<string | null>(null);
  const [textOpen, setTextOpen] = useState(false);
  const [textName, setTextName] = useState('');
  const [tierEdit, setTierEdit] = useState<{ id: string; label: string; color: string } | null>(
    null,
  );
  const [itemOptions, setItemOptions] = useState<TierItem | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const dialogTriggerRef = useRef<HTMLElement | null>(null);
  const resizeFocusRef = useRef<HTMLElement | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const show = useNotice((state) => state.show);
  const actionDialogOpen = customizeOpen || exportOpen || resetOpen;

  useLayoutEffect(() => {
    const page = pageRef.current;
    if (!page) return;
    const update = (width: number) => {
      const nextCompact = width <= COMPACT_EDITOR_WIDTH;
      if (width <= 0 || nextCompact === (page.dataset.compact === 'true')) return;
      const active = page.ownerDocument.activeElement;
      if (
        active instanceof HTMLElement &&
        page.contains(active.closest('[data-editor-secondary-action]'))
      ) {
        resizeFocusRef.current = active;
      }
      setCompact(nextCompact);
    };
    const style = getComputedStyle(page);
    update(page.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight));
    const observer = new ResizeObserver(([entry]) => {
      update(entry.contentRect.width);
    });
    observer.observe(page);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const previous = resizeFocusRef.current;
    resizeFocusRef.current = null;
    if (
      previous &&
      !previous.isConnected &&
      previous.ownerDocument.activeElement === previous.ownerDocument.body
    ) {
      focusEditorActions(pageRef.current);
    }
  }, [compact]);

  useEffect(() => {
    if (actionDialogOpen) return;
    const target = dialogTriggerRef.current;
    if (!target) return;
    dialogTriggerRef.current = null;
    if (target.isConnected && !target.matches(':disabled')) target.focus();
    else focusEditorActions(pageRef.current);
  }, [actionDialogOpen]);

  function openActionDialog(setOpen: (open: boolean) => void, trigger?: HTMLButtonElement) {
    const active = trigger ?? window.document.activeElement;
    if (active instanceof HTMLElement && pageRef.current?.contains(active)) {
      dialogTriggerRef.current = active;
    }
    setOpen(true);
  }

  const blocker = useBlocker({
    withResolver: true,
    shouldBlockFn: async () => {
      await waitForOperations();
      try {
        await flushEditor();
        return false;
      } catch {
        return true;
      }
    },
    enableBeforeUnload: () =>
      hasPendingOperations() || useEditorStore.getState().saveStatus !== 'saved',
  });

  useEffect(() => {
    useEditorStore.getState().open(initialProject);
  }, [initialProject]);
  useEffect(() => {
    const release = retainEditorAssets(initialProject.id);
    const session = useEditorStore.getState().session;
    return () => {
      void waitForOperations()
        .then(() => projects.flush())
        .catch(() => {})
        .finally(() => {
          if (useEditorStore.getState().session === session) {
            useEditorStore.setState({
              history: null,
              saveStatus: 'saved',
              error: null,
              conflict: false,
            });
          }
          release();
        });
    };
  }, [initialProject.id]);
  useEffect(() => {
    return subscribeToDataCleared(() => {
      setDataCleared(true);
      markEditorConflict();
      setCustomizeOpen(false);
      setAppearancePreview(null);
      setExportOpen(false);
      setTextOpen(false);
      setTierEdit(null);
      setItemOptions(null);
      setResetOpen(false);
    });
  }, []);
  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z') return;
      if (
        event.target instanceof HTMLElement &&
        (event.target.closest('input, textarea, [contenteditable]') ||
          event.target.closest('dialog'))
      )
        return;
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    }
    window.addEventListener('keydown', keyboard);
    return () => {
      window.removeEventListener('keydown', keyboard);
    };
  }, [undo, redo]);

  function onTierEdit(id: string) {
    const tier = project.tiers.find((entry) => entry.id === id);
    if (tier) setTierEdit({ id, label: tier.label, color: tier.color });
  }

  async function addImages(files: File[]) {
    if (!files.length) return;
    setBusy('Importing images');
    try {
      if (Object.keys(project.items).length + files.length > 2000)
        throw new Error('A project can contain up to 2,000 items.');
      await trackOperation(async () => {
        const imported = await importImages(files, project.id);
        await projects.addAssets(imported.assets);
        if (useEditorStore.getState().history?.document.id !== project.id) return;
        execute({ type: 'add-items', items: imported.items });
        setAssetRevision((revision) => revision + 1);
        const count = imported.items.length;
        show(count === 1 ? t('1 image added.') : t('{count} images added.', { count }));
      });
    } catch (error) {
      if (error instanceof SaveConflictError) markEditorConflict();
      show(t(error instanceof Error ? error.message : 'Could not import your images.'), true);
    } finally {
      setBusy(null);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  async function exportFile(kind: 'project' | 'image') {
    setBusy(kind === 'project' ? 'Saving project file' : 'Rendering image');
    try {
      await trackOperation(async () => {
        const layout =
          kind === 'image' ? await measureBoardLayout(boardRef.current, project) : undefined;
        const itemIds = layout
          ? [
              ...layout.tiers.flatMap((tier) => tier.items.map((item) => item.id)),
              ...(layout.unranked?.items.map((item) => item.id) ?? []),
            ]
          : Object.keys(project.items);
        const assets = await projects.assets(project.id, assetIdsForItems(project, itemIds));
        const bytes = layout
          ? await (
              await import('@/services/image-export/canvas-renderer')
            ).renderProjectPng(project, assets, layout)
          : await (await import('@/services/project-files/archive')).packProject(project, assets);
        const saved = await (
          await getFiles()
        ).saveFile(
          `${projectFilename(project.title)}.${kind === 'project' ? 'tier' : 'png'}`,
          bytes,
          kind,
        );
        if (saved) show(kind === 'project' ? t('Project file saved.') : t('PNG exported.'));
      });
    } catch (error) {
      show(t(error instanceof Error ? error.message : 'Could not export this project.'), true);
    } finally {
      setBusy(null);
    }
  }

  async function reloadLatest() {
    try {
      const latest = await projects.get(project.id);
      if (!latest) {
        // Discard the conflicted snapshot only after the user explicitly reloads.
        useEditorStore.setState({
          history: null,
          saveStatus: 'saved',
          error: null,
          conflict: false,
        });
        await navigate({ to: '/' });
      } else useEditorStore.getState().open(latest);
    } catch (error) {
      show(t(error instanceof Error ? error.message : 'Could not reload this project.'), true);
    }
  }

  const canUndo = !conflict && Boolean(history?.past.length);
  const canRedo = !conflict && Boolean(history?.future.length);
  const canExport = !dataCleared && !busy;
  const canEditAppearance = !conflict && !busy;
  const canResetRanking = !conflict && Boolean(rankedCount);

  return (
    <>
      <div className="editor-page" ref={pageRef} data-compact={compact ? 'true' : undefined}>
        <header className="editor-heading">
          <div className="editor-title-block">
            <h1 className="sr-only">{project.title}</h1>
            <input
              className="project-title-input"
              aria-label={t('Project title')}
              disabled={conflict}
              key={`${project.id}-title-${project.title}`}
              defaultValue={project.title}
              maxLength={160}
              onBlur={(event) => execute({ type: 'rename', title: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
              }}
            />
          </div>
          <div className="editor-heading-controls">
            <ThemeToggle />
            <output
              className="save-indicator"
              data-save={saveStatus}
              title={saveStatus === 'saved' ? t('All changes saved') : undefined}
            >
              {saveStatus === 'saved' ? (
                <>
                  <Check aria-hidden="true" size={16} />
                  <span className="sr-only">{t('All changes saved')}</span>
                </>
              ) : saveStatus === 'saving' ? (
                <>
                  <LoaderCircle aria-hidden="true" size={14} className="animate-spin" />
                  {t('Saving…')}
                </>
              ) : (
                t('Could not save')
              )}
            </output>
          </div>
          <div className="editor-export-actions">
            {!compact ? (
              <Button
                data-editor-secondary-action
                disabled={!canExport}
                onClick={() => void exportFile('project')}
              >
                <Save aria-hidden="true" size={16} /> {t('Save project')}
              </Button>
            ) : null}
            <Button
              variant="primary"
              disabled={!canExport}
              onClick={() => void exportFile('image')}
            >
              <ArrowDownToLine aria-hidden="true" size={16} /> {t('Export PNG')}
            </Button>
            {compact ? (
              <EditorActionsMenu
                groups={[
                  [
                    {
                      id: 'undo',
                      label: t('Undo'),
                      title: t('Undo (Ctrl/⌘ Z)'),
                      icon: Undo2,
                      shortcut: 'Ctrl/⌘ Z',
                      keyShortcuts: 'Control+Z Meta+Z',
                      disabled: !canUndo,
                      onSelect: undo,
                    },
                    {
                      id: 'redo',
                      label: t('Redo'),
                      title: t('Redo (Ctrl/⌘ Shift Z)'),
                      icon: Redo2,
                      shortcut: 'Ctrl/⌘ Shift Z',
                      keyShortcuts: 'Control+Shift+Z Meta+Shift+Z',
                      disabled: !canRedo,
                      onSelect: redo,
                    },
                  ],
                  [
                    {
                      id: 'customize',
                      label: t('Customize'),
                      icon: SlidersHorizontal,
                      disabled: !canEditAppearance,
                      onSelect: () => openActionDialog(setCustomizeOpen),
                    },
                    {
                      id: 'preview-export',
                      label: t('Preview PNG export'),
                      title: t('Preview and export options'),
                      icon: ScanEye,
                      disabled: !canEditAppearance,
                      onSelect: () => openActionDialog(setExportOpen),
                    },
                    {
                      id: 'save-project',
                      label: t('Save project'),
                      icon: Save,
                      disabled: !canExport,
                      onSelect: () => void exportFile('project'),
                    },
                  ],
                  [
                    {
                      id: 'reset-ranking',
                      label: t('Reset ranking'),
                      title: t('Move all items to Unranked'),
                      icon: RefreshCcw,
                      disabled: !canResetRanking,
                      onSelect: () => openActionDialog(setResetOpen),
                    },
                  ],
                ]}
              />
            ) : (
              <Button
                size="icon"
                data-editor-secondary-action
                data-editor-action-anchor
                aria-label={t('Preview PNG export')}
                title={t('Preview and export options')}
                disabled={!canEditAppearance}
                onClick={(event) => openActionDialog(setExportOpen, event.currentTarget)}
              >
                <ScanEye aria-hidden="true" size={17} />
              </Button>
            )}
          </div>
        </header>
        {saveError ? (
          <div role="alert" className="save-error-banner">
            <p>
              {dataCleared
                ? t('This project has been deleted.')
                : t('Your latest changes haven’t saved: {error}', { error: t(saveError) })}
            </p>
            {conflict ? (
              <>
                {dataCleared ? null : (
                  <Button onClick={() => void exportFile('project')} disabled={Boolean(busy)}>
                    {t('Save project copy')}
                  </Button>
                )}
                <Button onClick={() => void reloadLatest()}>{t('Reload latest')}</Button>
              </>
            ) : (
              <Button onClick={() => useEditorStore.getState().retrySave()}>
                {t('Try saving again')}
              </Button>
            )}
          </div>
        ) : null}
        <fieldset className="editor-toolbar">
          <legend className="sr-only">{t('Board tools')}</legend>
          <div className="toolbar-main">
            <SidebarToggle phoneTopIcons />
            <Button
              className="toolbar-add-item"
              variant="ghost"
              onClick={() => fileInput.current?.click()}
              disabled={conflict || Boolean(busy)}
            >
              <ImagePlus aria-hidden="true" size={16} /> {t('Add images')}
            </Button>
            <Button
              className="toolbar-add-item"
              variant="ghost"
              onClick={() => {
                setTextName('');
                setTextOpen(true);
              }}
              disabled={conflict || itemCount >= 2000}
            >
              <Type aria-hidden="true" size={16} /> {t('Text item')}
            </Button>
            <ItemShapePicker
              value={project.itemShape ?? 'square'}
              disabled={conflict || Boolean(busy)}
              onChange={(shape) => execute({ type: 'set-item-shape', shape })}
            />
            {!compact ? (
              <>
                <span className="toolbar-divider" aria-hidden="true" />
                <Button
                  className="toolbar-customize"
                  variant="ghost"
                  data-editor-secondary-action
                  disabled={!canEditAppearance}
                  onClick={(event) => openActionDialog(setCustomizeOpen, event.currentTarget)}
                >
                  <SlidersHorizontal aria-hidden="true" size={16} /> {t('Customize')}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  data-editor-secondary-action
                  aria-label={t('Undo')}
                  title={t('Undo (Ctrl/⌘ Z)')}
                  disabled={!canUndo}
                  onClick={undo}
                >
                  <Undo2 aria-hidden="true" size={17} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  data-editor-secondary-action
                  aria-label={t('Redo')}
                  title={t('Redo (Ctrl/⌘ Shift Z)')}
                  disabled={!canRedo}
                  onClick={redo}
                >
                  <Redo2 aria-hidden="true" size={17} />
                </Button>
              </>
            ) : null}
          </div>
          <div className="toolbar-summary">
            <output>
              {t('{ranked} / {total} ranked', { ranked: rankedCount, total: itemCount })}
            </output>
            {!compact ? (
              <Button
                variant="ghost"
                size="icon"
                data-editor-secondary-action
                aria-label={t('Reset ranking')}
                title={t('Move all items to Unranked')}
                disabled={!canResetRanking}
                onClick={(event) => openActionDialog(setResetOpen, event.currentTarget)}
              >
                <RefreshCcw aria-hidden="true" size={15} />
              </Button>
            ) : null}
            <Button
              variant="ghost"
              className="add-tier-button"
              disabled={conflict || project.tiers.length >= 30}
              onClick={() =>
                execute({
                  type: 'add-tier',
                  id: crypto.randomUUID(),
                  label: t('New tier'),
                  color: TIER_COLORS[project.tiers.length % TIER_COLORS.length],
                })
              }
            >
              <Plus size={16} aria-hidden="true" /> {t('Add a tier')}
            </Button>
          </div>
        </fieldset>
        <input
          className="sr-only"
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          multiple
          aria-label={t('Choose images')}
          onChange={(event) => void addImages(Array.from(event.target.files ?? []))}
        />
        <div inert={conflict} className="editor-board-content">
          <TierBoard
            boardRef={boardRef}
            project={project}
            urls={urls}
            onTierEdit={onTierEdit}
            onItemOptions={setItemOptions}
          />
        </div>
      </div>
      <CustomizationPanel
        open={customizeOpen}
        project={project}
        onClose={() => {
          setAppearancePreview(null);
          setCustomizeOpen(false);
        }}
        onPreview={setAppearancePreview}
        onCommit={(appearance) => {
          execute({ type: 'set-appearance', appearance });
          setAppearancePreview(null);
        }}
        onStyle={(style) => {
          execute({ type: 'apply-style', style });
          setAppearancePreview(null);
        }}
        onPalette={(colors) => execute({ type: 'apply-palette', colors })}
      />
      {exportOpen ? (
        <ExportPreview
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          project={project}
          boardRef={boardRef}
          busy={Boolean(busy)}
          onExport={() => void exportFile('image')}
        />
      ) : null}
      {busy ? (
        <output className="busy-pill">
          <LoaderCircle aria-hidden="true" size={16} className="animate-spin" />
          {t(busy)}…
        </output>
      ) : null}
      <Dialog open={textOpen} onClose={() => setTextOpen(false)} title={t('Add text item')}>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const name = textName.trim();
            if (!name) return;
            execute({
              type: 'add-items',
              items: [
                {
                  id: crypto.randomUUID(),
                  name,
                  color: ITEM_COLORS[Object.keys(project.items).length % ITEM_COLORS.length],
                },
              ],
            });
            setTextOpen(false);
          }}
        >
          <label className="field-label" htmlFor="item-name">
            {t('Item name')}
          </label>
          <input
            className="text-input"
            id="item-name"
            value={textName}
            onChange={(event) => setTextName(event.target.value)}
            required
            maxLength={160}
          />
          <div className="dialog-actions">
            <Button onClick={() => setTextOpen(false)}>{t('Cancel')}</Button>
            <Button variant="primary" type="submit">
              {t('Add item')}
            </Button>
          </div>
        </form>
      </Dialog>
      <Dialog open={Boolean(tierEdit)} onClose={() => setTierEdit(null)} title={t('Edit tier')}>
        {tierEdit ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              execute({ type: 'edit-tier', ...tierEdit });
              setTierEdit(null);
            }}
          >
            <label className="field-label" htmlFor="tier-label">
              {t('Tier label')}
            </label>
            <input
              className="text-input"
              id="tier-label"
              value={tierEdit.label}
              onChange={(event) => setTierEdit({ ...tierEdit, label: event.target.value })}
              maxLength={40}
              required
            />
            <label className="field-label mt-5" htmlFor="tier-color">
              {t('Color')}
            </label>
            <div className="color-picker-row">
              {TIER_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`color-swatch ${tierEdit.color === color ? 'color-selected' : ''}`}
                  style={{ background: color }}
                  aria-label={t('Use color {color}', { color })}
                  aria-pressed={tierEdit.color === color}
                  onClick={() => setTierEdit({ ...tierEdit, color })}
                />
              ))}
              <input
                type="color"
                id="tier-color"
                value={tierEdit.color}
                onChange={(event) => setTierEdit({ ...tierEdit, color: event.target.value })}
              />
            </div>
            <div className="dialog-actions">
              <Button
                variant="danger"
                disabled={project.tiers.length === 1}
                onClick={() => {
                  execute({ type: 'remove-tier', id: tierEdit.id });
                  setTierEdit(null);
                }}
              >
                <Trash2 size={15} /> {t('Delete tier')}
              </Button>
              <Button variant="primary" type="submit">
                {t('Save tier')}
              </Button>
            </div>
            <p className="dialog-help">{t('Deleting a tier moves its items to Unranked.')}</p>
          </form>
        ) : null}
      </Dialog>
      <Dialog
        open={Boolean(itemOptions)}
        onClose={() => setItemOptions(null)}
        title={itemOptions?.name ?? t('Item options')}
      >
        {itemOptions ? (
          <>
            <p className="field-label">{t('Move to a tier')}</p>
            <div className="move-options">
              {project.tiers.map((tier) => (
                <Button
                  key={tier.id}
                  onClick={() => {
                    execute({ type: 'move-item', id: itemOptions.id, target: tier.id });
                    setItemOptions(null);
                  }}
                >
                  <span className="move-color" style={{ background: tier.color }} />
                  {t('Move to {tier}', { tier: tier.label })}
                </Button>
              ))}
              <Button
                onClick={() => {
                  execute({ type: 'move-item', id: itemOptions.id, target: POOL_ID });
                  setItemOptions(null);
                }}
              >
                {t('Move to Unranked')}
              </Button>
            </div>
            <div className="dialog-actions">
              <Button
                variant="danger"
                onClick={() => {
                  execute({ type: 'remove-item', id: itemOptions.id });
                  setItemOptions(null);
                }}
              >
                <Trash2 size={15} /> {t('Remove item')}
              </Button>
              <Button onClick={() => setItemOptions(null)}>{t('Done')}</Button>
            </div>
            <p className="dialog-help">{t('You can undo a move or removal.')}</p>
          </>
        ) : null}
      </Dialog>
      <Dialog
        open={blocker.status === 'blocked'}
        onClose={() => blocker.reset?.()}
        title={t('Your latest changes haven’t saved.')}
      >
        <p className="text-secondary">
          {t('Stay here to retry saving or download a project file before leaving.')}
        </p>
        <div className="dialog-actions">
          <Button variant="danger" onClick={() => blocker.proceed?.()}>
            {t('Leave anyway')}
          </Button>
          <Button variant="primary" onClick={() => blocker.reset?.()}>
            {t('Keep editing')}
          </Button>
        </div>
      </Dialog>
      <Dialog open={resetOpen} onClose={() => setResetOpen(false)} title={t('Reset ranking?')}>
        <p className="text-secondary">
          {t('Move all items to Unranked. Tiers and images are kept.')}
        </p>
        <div className="dialog-actions">
          <Button onClick={() => setResetOpen(false)}>{t('Cancel')}</Button>
          <Button
            variant="primary"
            onClick={() => {
              execute({ type: 'reset' });
              setResetOpen(false);
            }}
          >
            {t('Reset ranking')}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
