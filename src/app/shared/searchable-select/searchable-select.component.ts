import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  forwardRef,
  Pipe,
  PipeTransform
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export interface SearchableSelectOption {
  value: string;
  label: string;
}

/**
 * Remplace un <select> classique par un champ de recherche : au-delà d'un
 * certain volume de données (risques, processus, agents...), un menu
 * déroulant natif devient inutilisable. Tape pour filtrer, clique pour
 * choisir — la valeur du FormControl reste le "value" de l'option (code
 * métier), comme un select normal.
 */
@Component({
  standalone: true,
  selector: 'app-searchable-select',
  imports: [CommonModule],
  template: `
    <div class="relative">
      <i *ngIf="compact" class="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400"></i>
      <input
        #inputRef
        type="text"
        [attr.placeholder]="placeholder"
        autocomplete="off"
        [disabled]="disabled"
        [value]="searchText"
        (input)="onInput($event)"
        (focus)="onFocus($event)"
        [class]="compact ? classeCompacte : classeNormale"
      />
      <div *ngIf="showDropdown && (filteredOptions.length > 0 || saisieLibrePossible)"
        class="absolute z-50 mt-1 w-full max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
        <div *ngFor="let opt of filteredOptions"
          (mousedown)="select(opt)"
          class="px-4 py-3 cursor-pointer hover:bg-slate-50 border-b border-slate-100 last:border-b-0 text-sm text-slate-700">
          {{ opt.label }}
        </div>
        <div *ngIf="saisieLibrePossible" (mousedown)="choisirSaisieLibre()"
          class="px-4 py-3 cursor-pointer bg-slate-50 hover:bg-emerald-50 text-sm text-slate-700">
          <span class="font-semibold text-emerald-700">Utiliser « {{ searchText.trim() }} »</span>
          <span *ngIf="libelleSaisieLibre" class="text-slate-500"> · {{ libelleSaisieLibre }}</span>
        </div>
      </div>
      <div *ngIf="showDropdown && filteredOptions.length === 0 && !saisieLibrePossible"
        class="absolute z-50 mt-1 w-full rounded-xl border border-slate-200 bg-white shadow-lg px-4 py-3 text-sm text-slate-400">
        Aucun résultat
      </div>
    </div>
  `,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SearchableSelectComponent),
      multi: true
    }
  ]
})
export class SearchableSelectComponent implements ControlValueAccessor, OnChanges {
  @Input() options: SearchableSelectOption[] = [];
  @Input() placeholder = 'Rechercher...';
  /** Variante compacte pour les barres de filtres (loupe, hauteur réduite) */
  @Input() compact = false;

  readonly classeNormale = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm focus:border-green-400 focus:outline-none focus:ring-1 focus:ring-green-400 transition-colors disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed';
  readonly classeCompacte = 'w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-700 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-100 disabled:text-slate-400';

  /**
   * Autorise une valeur hors liste : le texte saisi devient la valeur
   * (ex. une structure absente du système). Le parent distingue les deux
   * cas en cherchant la valeur parmi les options.
   */
  @Input() saisieLibre = false;
  /** Précision affichée à côté de la proposition de saisie libre */
  @Input() libelleSaisieLibre = '';

  /**
   * Désactivation "externe" (ex: [disabled]="!form.get('parent')?.value"
   * pour une cascade de champs), cumulable avec la désactivation pilotée
   * par Angular Reactive Forms via setDisabledState().
   */
  @Input()
  set disabled(value: boolean | null | undefined) {
    this.externalDisabled = !!value;
  }
  get disabled(): boolean {
    return this.externalDisabled || this.cvaDisabled;
  }

  /**
   * Choix (ou effacement) fait par l'utilisateur, jamais émis lors d'un
   * remplissage par le code : équivalent de (change) sur un select natif.
   */
  @Output() valeurChoisie = new EventEmitter<string | null>();

  searchText = '';
  showDropdown = false;
  filteredOptions: SearchableSelectOption[] = [];
  private externalDisabled = false;
  private cvaDisabled = false;

  private value: string | null = null;
  private onChange: (value: string | null) => void = () => {};
  private onTouched: () => void = () => {};

  constructor(private elementRef: ElementRef<HTMLElement>) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['options']) {
      // Pendant la saisie, on refiltre sans écraser le texte tapé
      if (this.showDropdown) this.filterOptions();
      else this.syncSearchTextWithValue();
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target as Node)) {
      this.showDropdown = false;
      this.syncSearchTextWithValue();
    }
  }

  onInput(event: Event): void {
    this.searchText = (event.target as HTMLInputElement).value;
    this.filterOptions();
    this.showDropdown = true;
    if (!this.searchText) {
      this.value = null;
      this.onChange(null);
      this.valeurChoisie.emit(null);
    }
  }

  onFocus(event: FocusEvent): void {
    // Comme un select : toutes les options à l'ouverture, même si une valeur
    // est déjà choisie. Le texte est sélectionné, taper lance une recherche.
    this.filteredOptions = this.options;
    (event.target as HTMLInputElement).select();
    this.showDropdown = true;
  }

  private filterOptions(): void {
    const terme = this.searchText.trim().toLowerCase();
    this.filteredOptions = !terme
      ? this.options
      : this.options.filter(o => o.label.toLowerCase().includes(terme));
  }

  /** Texte saisi qui ne correspond exactement à aucune option */
  get saisieLibrePossible(): boolean {
    const t = this.searchText.trim().toLowerCase();
    return this.saisieLibre && !!t && !this.options.some(o => o.label.toLowerCase() === t);
  }

  choisirSaisieLibre(): void {
    this.value = this.searchText.trim();
    this.searchText = this.value;
    this.showDropdown = false;
    this.onChange(this.value);
    this.onTouched();
    this.valeurChoisie.emit(this.value);
  }

  select(opt: SearchableSelectOption): void {
    this.value = opt.value;
    this.searchText = opt.label;
    this.showDropdown = false;
    this.onChange(this.value);
    this.onTouched();
    this.valeurChoisie.emit(this.value);
  }

  private syncSearchTextWithValue(): void {
    const selected = this.options.find(o => o.value === this.value);
    this.searchText = selected ? selected.label : (this.value ?? '');
  }

  writeValue(value: string | null): void {
    this.value = value;
    this.syncSearchTextWithValue();
  }

  registerOnChange(fn: (value: string | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.cvaDisabled = isDisabled;
  }
}

/**
 * Transforme une liste d'objets en options de recherche (pur : même tableau
 * en entrée => mêmes options, ce qui évite de réinitialiser la saisie).
 * Ex. : unites | optionsRecherche:'code':'libelle':'code' => « CODE — Libellé ».
 */
@Pipe({ name: 'optionsRecherche', standalone: true, pure: true })
export class OptionsRecherchePipe implements PipeTransform {
  transform(items: any[] | null | undefined, cleValeur: string, cleLibelle: string, clePrefixe?: string): SearchableSelectOption[] {
    return (items ?? []).map(i => ({
      value: String(i?.[cleValeur] ?? ''),
      label: (clePrefixe && i?.[clePrefixe] ? i[clePrefixe] + ' — ' : '') + (i?.[cleLibelle] ?? '')
    }));
  }
}
