import powerbi from 'powerbi-visuals-api';
import {mapTable} from './key-submissions.logic';
import {render} from './key-submissions.ui';
import '../style/visual.less';

export class Visual implements powerbi.extensibility.visual.IVisual {
  private root: HTMLElement;
  private host: powerbi.extensibility.visual.IVisualHost;
  private rows: any[] = [];
  private missing = ['SubID', 'KeySubmission', 'BusinessUnit', 'a dispatch, submission or approval date'];
  private notice = '';
  private dispatchMapped = false;
  private viewport = {width: 800, height: 650};
  private state: any = {query: '', page: 0, selected: null, dispatchFilter: 'all', presentation: true, theme: 'light'};

  constructor(options: powerbi.extensibility.visual.VisualConstructorOptions) {
    this.host = options.host;
    this.root = document.createElement('div');
    options.element.append(this.root);
  }

  private draw(previousSelected: string | null = null) {
    const active = document.activeElement as HTMLInputElement;
    const ownsFocus = this.root.contains(active);
    const focusKey = ownsFocus ? active.getAttribute('data-focus-key') : null;
    const ariaLabel = ownsFocus ? active.getAttribute('aria-label') : null;
    const isSearch = ownsFocus && active.type === 'search';
    const selectionStart = isSearch ? active.selectionStart : null;
    const selectionEnd = isSearch ? active.selectionEnd : null;
    const scrollTop = this.root.scrollTop;
    const tilesScroll = this.root.querySelector<HTMLElement>('.exec-rows')?.scrollTop;
    const detailScroll = this.root.querySelector<HTMLElement>('.detailPanel')?.scrollTop;
    const view = render(this.root, this.rows, {
      missing: this.missing, notice: this.notice, dispatchMapped: this.dispatchMapped,
      viewport: this.viewport, state: this.state,
      onChange: (patch: any) => {
        const selected = this.state.selected;
        this.state = {...this.state, ...patch};
        this.draw(selected);
      }
    });
    if (view) this.state.page = view.page;
    this.root.scrollTop = this.state.presentation && this.state.executive !== false ? 0 : scrollTop;
    const tiles = this.root.querySelector<HTMLElement>('.exec-rows');
    if (tiles && tilesScroll !== undefined) tiles.scrollTop = tilesScroll;
    if (this.state.selected) {
      const panel = this.root.querySelector<HTMLElement>('.detailPanel');
      if (panel && detailScroll !== undefined && (!previousSelected || previousSelected === this.state.selected)) panel.scrollTop = detailScroll;
      return;
    }
    let target: HTMLElement | undefined;
    if (previousSelected) {
      target = Array.from(this.root.querySelectorAll<HTMLElement>('button[data-record-id]'))
        .find(node => node.getAttribute('data-record-id') === previousSelected);
      if (!target && tiles) {
        target = Array.from(tiles.querySelectorAll<HTMLElement>('button[data-record-ids]'))
          .find(node => JSON.parse(node.dataset.recordIds || '[]').includes(previousSelected));
      }
    } else if (focusKey || ariaLabel) {
      target = Array.from(this.root.querySelectorAll<HTMLElement>('button,input,select,summary'))
        .find(node => focusKey ? node.getAttribute('data-focus-key') === focusKey : node.getAttribute('aria-label') === ariaLabel);
    }
    if (target) {
      target.focus({preventScroll: true});
      if (tiles && previousSelected) target.scrollIntoView({block: 'nearest'});
      if (isSearch && target instanceof HTMLInputElement && selectionStart !== null) {
        target.setSelectionRange(selectionStart, selectionEnd ?? selectionStart);
      }
    }
  }

  public update(options: powerbi.extensibility.visual.VisualUpdateOptions): void {
    this.host.eventService?.renderingStarted(options);
    try {
      this.viewport = {width: options.viewport.width, height: options.viewport.height};
      this.root.style.width = this.viewport.width + 'px';
      this.root.style.height = this.viewport.height + 'px';
      let more = false;
      if (options.dataViews?.[0] || (options.type & 2)) {
        const data = options.dataViews?.[0], mapped = mapTable(data?.table);
        this.rows = mapped.rows;
        this.missing = mapped.missing;
        this.dispatchMapped = mapped.dispatchMapped;
        more = !!data?.metadata?.segment;
        this.notice = more ? 'Loading more data — counts reflect delivered records.' : '';
      }
      this.draw();
      if (more && !this.host.fetchMoreData(true)) {
        this.notice = 'Power BI limited the delivered records. Counts are partial; narrow report filters to review the remainder.';
        this.draw();
      }
      this.host.eventService?.renderingFinished(options);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.root.textContent = 'Unable to render: ' + message;
      this.host.eventService?.renderingFailed(options, message);
    }
  }

  public getFormattingModel(): powerbi.visuals.FormattingModel { return {cards: []}; }
  public destroy(): void { this.root.remove(); }
}
