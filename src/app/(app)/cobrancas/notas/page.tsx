import { Card, PageHeader } from "@/components/ui";
import { deferredIntegrations } from "@/integrations/mail";

export default function NotasPage() {
  return (
    <div>
      <PageHeader title="Notas de serviço" description="A emissão de NFS-e fica de fora porque não está integrada na Cruz." />
      <Card><p>{deferredIntegrations.nfse.message}</p><p className="mt-2 text-sm text-muted">Quando houver certificado e códigos de serviço, esta tela passa a listar PDF e XML. Hoje o botão Emitir NF nas cobranças só registra a pendência.</p></Card>
    </div>
  );
}
