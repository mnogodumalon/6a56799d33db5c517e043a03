import type { Testergebnisse } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';

export interface TestergebnisseDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Testergebnisse;
}

export function TestergebnisseDetails({
  record,
}: TestergebnisseDetailsProps) {
  return (
    <>
      <RecordSection title="Details" cols={2}>
        <RecordField label="Vorname" value={record.fields.vorname} format="text" />
        <RecordField label="Nachname" value={record.fields.nachname} format="text" />
        <RecordField label="Testdatum" value={record.fields.testdatum} format="date" />
        <RecordField label="Thema" value={record.fields.thema} format="text" />
        <RecordField label="Ergebnis (Punkte)" value={record.fields.ergebnis} format="text" />
        <RecordField label="Bewertung" value={record.fields.bewertung} format="pill" />
        <RecordField label="Anmerkungen" value={record.fields.anmerkungen} format="longtext" className="md:col-span-2" />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.TESTERGEBNISSE} recordId={record.record_id} />
    </>
  );
}
