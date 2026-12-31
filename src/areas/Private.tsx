import { useEffect, useRef, useState } from 'react'
import { Button, IconButton, ListRow, Notice, Overlay } from '../shared/ui'
import { DemoPropertyRepository, type PropertyDraft } from '../entities/property/demo'
import { DemoUnitRepository, unitDetailView, type DemoUnit } from '../entities/unit/demo'
import { RegisterProperty } from '../features/property/register-property/RegisterProperty'
import { ContactVisitor } from '../features/visit/contact-visitor/ContactVisitor'
import { ManageSlots } from '../features/visit/manage-slots/ManageSlots'
import { RegisterUnit } from '../features/unit/register-unit/RegisterUnit'
import { UnitDetail } from '../features/unit/browse-units/UnitDetail'
import { OccupancyHistory } from '../features/unit/occupancy-history/OccupancyHistory'
import { OccupiedDetail } from '../features/unit/occupied-detail/OccupiedDetail'
import { OccupiedEdit } from '../features/unit/occupied-edit/OccupiedEdit'
import { BrowseLeases } from '../features/lease/browse-leases/BrowseLeases'
import { LeaseDetail } from '../features/lease/browse-leases/LeaseDetail'
import { ContractPreview } from '../features/lease/view-contract/ContractPreview'
import { AttachAddendum } from '../features/lease/attach-addendum/AttachAddendum'
import { RegisterLease } from '../features/lease/register-lease/RegisterLease'
import { RenewLease } from '../features/lease/renew-lease/RenewLease'
import { CloseLease } from '../features/lease/close-lease/CloseLease'
import { EditLease } from '../features/lease/edit-lease/EditLease'
import { ReassignUnit } from '../features/lease/reassign-unit/ReassignUnit'
import { InspectAccess } from '../features/access/inspect-access/InspectAccess'
import { demoLeases } from '../entities/lease/demo'
import { BrowseResidents } from '../features/resident/browse-residents/BrowseResidents'
import { ResidentDetail } from '../features/resident/browse-residents/ResidentDetail'
import { ResidentForm } from '../features/resident/register-resident/ResidentForm'
import { demoResidents, type DemoResident } from '../entities/resident/demo'
import { BrowseUnits } from '../features/unit/browse-units/BrowseUnits'
import { SearchPortfolio } from '../features/portfolio/search-portfolio/SearchPortfolio'
import { NotificationInbox } from '../features/notification/notification-inbox/NotificationInbox'
import { ManagementMenu } from '../features/portfolio/quick-actions/ManagementMenu'
import { QuickActions } from '../features/portfolio/quick-actions/QuickActions'
import { SelectPeriod, periodLabel } from '../features/portfolio/select-period/SelectPeriod'
import { BlockUnit } from '../features/unit/block-unit/BlockUnit'
import { EditUnit } from '../features/unit/edit-unit/EditUnit'
import { PropertyDetail } from '../features/property/browse-properties/PropertyDetail'
import { EditProperty } from '../features/property/edit-property/EditProperty'
import { ChangeCover } from '../features/property/edit-property/ChangeCover'
import {
  ArchiveProperty,
  ArchivedProperties,
} from '../features/property/archive-property/ArchiveProperty'
import {
  BrowseProperties,
  type PropertyFilters,
} from '../features/property/browse-properties/BrowseProperties'
import { Portfolio, PortfolioContext } from './admin/components/Portfolio'
import { PeopleContext } from './admin/components/PeopleContext'
import { assets } from '../entities/session/model'
import { titles, usePrivate } from '../entities/session/flow'
import { EditProfile } from '../features/account/edit-profile/EditProfile'
import { ManagePaymentMethods } from '../features/account/manage-payment-methods/ManagePaymentMethods'
import { SecuritySettings } from '../features/account/security-settings/SecuritySettings'
import { AccessibilitySettings } from '../features/account/accessibility-settings/AccessibilitySettings'
import { NotificationSettings } from '../features/account/notification-settings/NotificationSettings'
import { InstallApp, type InstallPrompt } from '../features/account/install-app/InstallApp'
import { HelpCenter } from '../features/support/help-center/HelpCenter'
import { SupportRequest } from '../features/support/support-request/SupportRequest'
import { MyLease } from '../features/stay/my-lease/MyLease'
import { TenantLease } from '../features/stay/tenant-lease/TenantLease'
import { TenantBalance } from '../features/billing/tenant-balance/TenantBalance'
import { SubmitProof } from '../features/billing/submit-proof/SubmitProof'
import { ProofStatus } from '../features/billing/submit-proof/ProofStatus'
import { PaymentInstructions } from '../features/billing/payment-instructions/PaymentInstructions'
import { BrowseCollections } from '../features/billing/browse-collections/BrowseCollections'
import { ReviewPayment } from '../features/billing/review-payment/ReviewPayment'
import { SendReminder } from '../features/billing/send-reminder/SendReminder'
import { RegisterPayment } from '../features/billing/register-payment/RegisterPayment'
import { ViewReceipt } from '../features/billing/view-receipt/ViewReceipt'
import { AdjustPayment } from '../features/billing/adjust-payment/AdjustPayment'
import { PaymentConfirmation } from '../features/billing/payment-confirmation/PaymentConfirmation'
import { TenantHome } from './tenant/pages/TenantHome'
import { BrowseUtilities } from '../features/utility/browse-utilities/BrowseUtilities'
import { ChargeBreakdown } from '../features/utility/charge-breakdown/ChargeBreakdown'
import { ViewUtilityBill } from '../features/utility/view-utility-bill/ViewUtilityBill'
import { TenantUtilitiesContext } from './tenant/components/TenantUtilitiesContext'
import { ConsumptionHistory } from '../features/utility/consumption-history/ConsumptionHistory'
import { AdminUtilities } from '../features/utility/browse-utilities/AdminUtilities'
import { DistributeWater } from '../features/utility/distribute-water/DistributeWater'
import { AdminUtilitiesContext } from './admin/components/AdminUtilitiesContext'
import { RecordElectricity } from '../features/utility/record-electricity/RecordElectricity'
import { DistributeExpense } from '../features/utility/distribute-expense/DistributeExpense'
import { AdjustDistribution } from '../features/utility/adjust-distribution/AdjustDistribution'
import { AdminUtilityDetails } from '../features/utility/browse-utilities/AdminUtilityDetails'
import { TenantInbox } from '../features/notification/notification-inbox/TenantInbox'
import { TenantMessages } from '../features/messaging/tenant-messages/TenantMessages'
import { TenantHelp } from '../features/support/tenant-help/TenantHelp'
import { AdminMessages } from '../features/messaging/admin-messages/AdminMessages'
import { AdminMaintenance } from '../features/maintenance/admin-maintenance/AdminMaintenance'
import { PublicationDemo } from '../features/publication/manage-listings/PublicationDemo'
import { AdminVisits } from '../features/visit/admin-visits/AdminVisits'
import { ReportContext, ReportDemo, useReportDemo } from '../features/report/ReportDemo'
import { AdminVisitsContext } from './admin/components/AdminVisitsContext'
import { ListingDetail } from '../features/listing/listing-detail/ListingDetail'
import type { PublicationSource } from '../entities/listing/demo'
import { demoContacts, demoContactLeases, type DemoContact } from '../entities/communication/demo'
import {
  demoDebts,
  demoProofs,
  formatDemoMoney,
  type DemoDebt,
  type DemoProof,
} from '../entities/billing/demo'
import { CollectionsContext } from './admin/components/CollectionsContext'
import { SignOut } from '../features/access/sign-out/SignOut'
import { ManageSessions } from '../features/access/manage-sessions/ManageSessions'
import {
  AdminSidebar,
  AdminContextPanel,
  AdminSettings,
  AdminTopbar,
  AdminBottomNavigation,
} from './admin/components/AdminChrome'
import {
  TenantSidebar,
  TenantTopbar,
  TenantContextPanel,
  TenantProfile,
  TenantBottomNavigation,
} from './tenant/components/TenantChrome'
import { TenantStayContext } from './tenant/components/TenantStayContext'
import { TenantCommunicationContext } from './tenant/components/TenantCommunicationContext'
import { AdminCommunicationContext } from './admin/components/AdminCommunicationContext'
import { AdminPublicationContext } from './admin/components/AdminPublicationContext'
function MissingUnit() {
  const { go } = usePrivate()
  useEffect(() => {
    go('A301', 'El espacio ya no está disponible.', true)
  }, [])
  return null
}
function MissingResident() {
  const { go } = usePrivate()
  useEffect(() => {
    go('A601', 'La ficha ya no está disponible.', true)
  }, [])
  return null
}
function MissingLease() {
  const { go } = usePrivate()
  useEffect(() => {
    go('A501', 'El alquiler ya no está disponible.', true)
  }, [])
  return null
}
function Task({
  prompt,
  clear,
  properties,
  units,
  selectedProperty,
  selectProperty,
  selectedUnit,
  selectUnit,
  filters,
  setFilters,
  unitType,
  setUnitType,
  search,
  setSearch,
  openPeriod,
  noticesRead,
  setNoticesRead,
  period,
  amountsHidden,
  setAmountsHidden,
  selectedProof,
  setSelectedProof,
  selectedDebt,
  setSelectedDebt,
  contact,
  setContact,
  publicationSource,
  setPublicationSource,
  publicationNewRequest,
}: {
  prompt?: InstallPrompt
  clear: () => void
  properties: DemoPropertyRepository
  units: DemoUnitRepository
  selectedProperty: string
  selectProperty: (id: string) => void
  selectedUnit: string
  selectUnit: (id: string) => void
  filters: PropertyFilters
  setFilters: (filters: PropertyFilters) => void
  unitType: string
  setUnitType: (type: string) => void
  search: { query: string; category: number }
  setSearch: (search: { query: string; category: number }) => void
  openPeriod: () => void
  noticesRead: boolean
  setNoticesRead: (read: boolean) => void
  period: string
  amountsHidden: boolean
  setAmountsHidden: (value: boolean) => void
  selectedProof: DemoProof
  setSelectedProof: (proof: DemoProof) => void
  selectedDebt: DemoDebt
  setSelectedDebt: (debt: DemoDebt) => void
  contact: DemoContact
  setContact: (contact: DemoContact) => void
  publicationSource: PublicationSource | null
  setPublicationSource: (source: PublicationSource | null) => void
  publicationNewRequest: number
}) {
  const { main, go, back, future, commit, session } = usePrivate()
  const report = useReportDemo()
  const previousReportView = useRef(main)
  useEffect(() => {
    if (
      main === 'A1204' &&
      previousReportView.current !== 'A1204' &&
      !report.editRequested.current
    ) {
      report.setDraft({
        id: '',
        property:
          previousReportView.current === 'A913'
            ? 'Los Olivos'
            : report.filters.properties.length === 1
              ? report.filters.properties[0]
              : 'Los Olivos',
        category: 'Mantenimiento',
        concept: '',
        cents: 0,
        date: '2026-07-08',
      })
      report.setAmount('')
      report.setError('')
    }
    if (
      (main === 'A1201' && previousReportView.current !== 'A1201') ||
      (!['A1207', 'A1208', 'A1212'].includes(main) &&
        ['A1207', 'A1208', 'A1212'].includes(previousReportView.current))
    ) {
      report.setCollectionScope(null)
      report.setContent(['Ingresos', 'Gastos propios', 'Ocupación'])
    }
    report.editRequested.current = false
    previousReportView.current = main
  }, [main])
  const [proofOpen, setProofOpen] = useState(false)
  const [visitorContactOpen, setVisitorContactOpen] = useState(false)
  const [utilityPreferences, setUtilityPreferences] = useState([true, true, true, true])
  const [utilityMethod, setUtilityMethod] = useState('Por igual')
  const [collectionsQuery, setCollectionsQuery] = useState('')
  const [collectionsMethod, setCollectionsMethod] = useState('Todos')
  const [collectionsFilters, setCollectionsFilters] = useState({
    building: 'Todos',
    period: 'Todos',
    partial: false,
  })
  useEffect(() => setProofOpen(false), [session.lease?.stayId])
  const [residents, setResidents] = useState<DemoResident[]>(() => [...demoResidents])
  const [selectedResident, setSelectedResident] = useState('')
  const [residentQuery, setResidentQuery] = useState('')
  const [selectedLease, setSelectedLease] = useState('')
  const [reassignmentResult, setReassignmentResult] = useState<{
    name: string
    start: string
  } | null>(null)
  const [creatingLeaseResident, setCreatingLeaseResident] = useState(false)
  const resident = residents.find((item) => item.id === selectedResident)
  const lease = [...demoLeases, ...demoContactLeases].find((item) => item.id === selectedLease)
  const openExampleHistory = () => {
    selectUnit('demo-history')
    go('A412')
  }
  const publicationFromUnit = (unit: DemoUnit, destination: 'A1017' | 'A1014') => {
    const property = properties.list().find((item) => item.id === unit.propertyId)
    if (!property) return
    setPublicationSource({
      id: unit.id,
      name: property.name,
      number: unit.number,
      kind: unit.type,
      district: property.district,
      rentCents: unit.rentCents,
      area: unit.area,
      bedrooms: unit.bedrooms,
      bathrooms: unit.bathrooms,
      bathroom: unit.bathroomKind === 'compartido' ? 'Compartido' : 'Privado',
    })
    go(destination)
  }
  switch (main) {
    case 'A1201':
    case 'A1202':
    case 'A1203':
    case 'A1204':
    case 'A1205':
    case 'A1206':
    case 'A1207':
    case 'A1208':
    case 'A1209':
    case 'A1210':
    case 'A1211':
    case 'A1212':
      return <ReportDemo model={report} />
    case 'A1105':
      return <ManageSlots onFinish={() => go('A1101')} />
    case 'A1101':
    case 'A1102':
    case 'A1103':
    case 'A1106':
    case 'A1108':
    case 'A1109':
    case 'A1110':
    case 'A1111':
    case 'A1112':
      return (
        <>
          <AdminVisits onContact={() => setVisitorContactOpen(true)} />
          <ContactVisitor
            open={visitorContactOpen}
            onDismiss={() => setVisitorContactOpen(false)}
          />
        </>
      )
    case 'A1001':
    case 'A1002':
    case 'A1003':
    case 'A1004':
    case 'A1005':
    case 'A1006':
    case 'A1007':
    case 'A1008':
    case 'A1009':
    case 'A1010':
    case 'A1011':
    case 'A1012':
    case 'A1013':
    case 'A1014':
    case 'A1015':
    case 'A1016':
    case 'A1017':
    case 'A1018':
    case 'A1019':
    case 'A1020':
    case 'A1021':
    case 'A1022':
    case 'A1023':
      return (
        <PublicationDemo
          initialSource={publicationSource}
          onSourceChange={setPublicationSource}
          newRequest={publicationNewRequest}
          renderSchedule={(onClose) => <ManageSlots onFinish={onClose} />}
          renderPreview={(projection, onBack, source) => (
            <ListingDetail
              preview
              projection={projection}
              onBack={onBack}
              listing={source ? { ...source, entryCents: 0, amenities: [] } : undefined}
            />
          )}
        />
      )
    case 'A901':
    case 'A902':
    case 'A903':
    case 'A904':
    case 'A905':
    case 'A906':
    case 'A907':
    case 'A908':
    case 'A909':
    case 'A917':
    case 'A918':
    case 'A919':
    case 'A921':
      return (
        <AdminMessages
          contact={contact}
          selectContact={setContact}
          renew={() => {
            setSelectedLease('chat-andres-lease')
            go('A521')
          }}
        />
      )
    case 'A910':
    case 'A911':
    case 'A912':
    case 'A913':
    case 'A914':
    case 'A915':
    case 'A916':
    case 'A920':
      return (
        <AdminMaintenance
          openLucia={() => {
            setContact(demoContacts[0])
            go('A902')
          }}
        />
      )
    case 'I701':
    case 'I702':
    case 'I703':
    case 'I704':
    case 'I705':
    case 'I706':
    case 'I707':
    case 'I708':
    case 'I709':
    case 'I710':
    case 'I711':
    case 'I712':
      return <TenantHelp key={session.lease?.stayId ?? session.id} />
    case 'I601':
    case 'I602':
    case 'I603':
    case 'I604':
    case 'I605':
    case 'I606':
    case 'I607':
    case 'I608':
    case 'I609':
      return <TenantMessages key={session.lease?.stayId ?? session.id} />
    case 'A801':
      return (
        <>
          <AdminUtilities />
          <DistributeWater />
        </>
      )
    case 'A816':
    case 'A823':
      return <AdminUtilities />
    case 'A802':
    case 'A803':
    case 'A804':
    case 'A805':
    case 'A806':
    case 'A807':
    case 'A808':
    case 'A809':
    case 'A821':
    case 'A827':
    case 'A828':
    case 'A829':
      return <DistributeWater />
    case 'A810':
    case 'A811':
    case 'A812':
    case 'A813':
    case 'A822':
      return <RecordElectricity />
    case 'A814':
    case 'A815':
      return <DistributeExpense />
    case 'A817':
    case 'A818':
      return <AdjustDistribution />
    case 'A819':
    case 'A820':
    case 'A824':
    case 'A825':
    case 'A826':
    case 'A830':
      return (
        <AdminUtilityDetails
          preferences={utilityPreferences}
          setPreferences={setUtilityPreferences}
          method={utilityMethod}
          setMethod={setUtilityMethod}
        />
      )
    case 'I501':
      return <BrowseUtilities />
    case 'I502':
    case 'I504':
      return <ChargeBreakdown />
    case 'I503':
    case 'I505':
    case 'I508':
      return <ViewUtilityBill />
    case 'I506':
    case 'I507':
      return <ConsumptionHistory />
    case 'A701':
    case 'A702':
    case 'A703':
    case 'A706':
    case 'A717':
    case 'A722':
      return (
        <>
          <BrowseCollections
            onExport={(scope) => {
              report.setCollectionScope(scope)
              report.setContent(['Ingresos'])
              report.setError('')
              go('A1207')
            }}
            debt={selectedDebt}
            onDebt={setSelectedDebt}
            query={collectionsQuery}
            setQuery={setCollectionsQuery}
            method={collectionsMethod}
            setMethod={setCollectionsMethod}
            filters={collectionsFilters}
            setFilters={setCollectionsFilters}
            onReceipt={(proof) => {
              setSelectedProof(proof)
              go('A711')
            }}
            onReview={(proof) => {
              setSelectedProof(proof)
              go(proof.id === 'andres' ? 'A723' : 'A707')
            }}
          />
          <SendReminder debt={selectedDebt} />
        </>
      )
    case 'A705':
    case 'A721':
      return <SendReminder debt={selectedDebt} />
    case 'A714':
    case 'A716':
    case 'A726':
    case 'A727':
      return (
        <RegisterPayment
          debt={selectedDebt}
          onDuplicate={() => {
            setSelectedProof(demoProofs[0])
            go('A710')
          }}
        />
      )
    case 'A711':
      return (
        <>
          <ViewReceipt
            person={selectedProof.person}
            amount={formatDemoMoney(selectedProof.amountCents)}
            onBack={() => go('A701')}
            onAdjust={() => go('A728')}
          />
          <AdjustPayment />
        </>
      )
    case 'A707':
    case 'A708':
    case 'A710':
    case 'A713':
    case 'A723':
      return <ReviewPayment proof={selectedProof} />
    case 'A501':
    case 'A512':
    case 'A520':
      return (
        <BrowseLeases
          leases={demoLeases}
          openMessage={(item) => {
            setContact({
              id: `lease:${item.id}`,
              name: item.name,
              detail: item.detail,
              leaseId: item.id,
            })
            go('A902')
          }}
          prepareRenewal={(id) => {
            setSelectedLease(id)
            go('A521')
          }}
          openLease={(id) => {
            if (demoLeases.find((item) => item.id === id)?.status === 2) {
              openExampleHistory()
              return
            }
            setSelectedLease(id)
            go('A502')
          }}
        />
      )
    case 'A502':
      return lease ? <LeaseDetail lease={lease} onHistory={openExampleHistory} /> : <MissingLease />
    case 'A510':
      return lease ? (
        <>
          <ContractPreview lease={lease} />
          <AttachAddendum lease={lease} />
        </>
      ) : (
        <MissingLease />
      )
    case 'A513':
    case 'A514':
    case 'A521':
    case 'A522':
      return lease ? <RenewLease key={lease.id} lease={lease} /> : <MissingLease />
    case 'A515':
    case 'A516':
    case 'A518':
      return lease ? (
        <CloseLease key={lease.id} lease={lease} onHistory={openExampleHistory} />
      ) : (
        <MissingLease />
      )
    case 'A519':
      return lease ? <EditLease key={lease.id} lease={lease} /> : <MissingLease />
    case 'A523':
    case 'A525':
      return lease ? (
        <ReassignUnit
          key={lease.id}
          lease={lease}
          residents={residents}
          onHistory={openExampleHistory}
          result={reassignmentResult}
          saveResult={setReassignmentResult}
        />
      ) : (
        <MissingLease />
      )
    case 'A503':
    case 'A504':
    case 'A505':
    case 'A506':
    case 'A508':
      return (
        <>
          <RegisterLease
            properties={properties.list()}
            units={units.list()}
            residents={residents}
            registerResident={() => setCreatingLeaseResident(true)}
          />
          <Overlay
            title="Registrar inquilino"
            open={main === 'A504' && creatingLeaseResident}
            onDismiss={() => setCreatingLeaseResident(false)}
          >
            <Notice icon="info">
              Registro de demostración; los datos se mantienen solo durante esta sesión.
            </Notice>
            <Button
              variant="link"
              onClick={() => {
                setCreatingLeaseResident(false)
                go('A603')
              }}
            >
              Registrar desde el directorio y volver a elegir espacio
            </Button>
            <ResidentForm
              save={(draft) => {
                setResidents((items) => [
                  ...items,
                  {
                    ...draft,
                    id: globalThis.crypto.randomUUID(),
                    status: 'unassigned',
                    detail: 'Sin asignar',
                  },
                ])
                setCreatingLeaseResident(false)
              }}
              cancel={() => setCreatingLeaseResident(false)}
            />
          </Overlay>
        </>
      )
    case 'A601':
    case 'A604':
    case 'A617':
      return (
        <BrowseResidents
          residents={residents}
          query={residentQuery}
          setQuery={setResidentQuery}
          openResident={(id) => {
            if (residents.find((item) => item.id === id)?.status === 'previous') {
              openExampleHistory()
              return
            }
            setSelectedResident(id)
            go('A602')
          }}
        />
      )
    case 'A606':
    case 'A607':
    case 'A609':
    case 'A612':
    case 'A613':
    case 'A614':
    case 'A615':
    case 'A616':
    case 'A618':
      return <InspectAccess onHistory={openExampleHistory} accountName={reassignmentResult?.name} />
    case 'A602':
      return resident ? (
        <ResidentDetail
          resident={resident}
          openMessage={() => {
            setContact({
              id: `resident:${resident.id}`,
              name: resident.name,
              detail: resident.detail,
              leaseId: demoLeases.some((item) => item.id === resident.id) ? resident.id : undefined,
            })
            go('A902')
          }}
          {...(demoLeases.some((item) => item.id === resident.id && item.status !== 2)
            ? {
                openLease: () => {
                  setSelectedLease(resident.id)
                  go('A502')
                },
                openContract: () => {
                  setSelectedLease(resident.id)
                  go('A510')
                },
              }
            : {})}
        />
      ) : (
        <MissingResident />
      )
    case 'A603':
      return (
        <ResidentForm
          save={(draft) => {
            setResidents((items) => [
              ...items,
              {
                ...draft,
                id: globalThis.crypto.randomUUID(),
                status: 'unassigned',
                detail: 'Sin asignar',
              },
            ])
            go('A604', 'Inquilino registrado en la demostración.')
          }}
          cancel={() => go('A601')}
        />
      )
    case 'A605':
      return resident ? (
        <ResidentForm
          key={resident.id}
          initial={resident}
          detail={resident.detail}
          save={(draft) => {
            setResidents((items) =>
              items.map((item) => (item.id === resident.id ? { ...item, ...draft } : item)),
            )
            go('A602', 'Datos actualizados en la demostración.')
          }}
          cancel={() => go('A602')}
        />
      ) : (
        <MissingResident />
      )
    case 'A206':
    case 'A207':
      return (
        <NotificationInbox
          read={noticesRead}
          setRead={setNoticesRead}
          onOpenProof={() => {
            setSelectedProof(demoProofs[0])
            go('A707')
          }}
        />
      )
    case 'A204':
    case 'A205':
      return (
        <SearchPortfolio
          properties={properties.list()}
          units={units.list()}
          residents={residents}
          leases={demoLeases}
          search={search}
          setSearch={setSearch}
          openProperty={(id) => {
            selectProperty(id)
            go('A304')
          }}
          openUnit={(unit) => {
            selectProperty(unit.propertyId)
            selectUnit(unit.id)
            go(unitDetailView(unit))
          }}
          openResident={(item) => {
            if (item.status === 'previous') {
              openExampleHistory()
              return
            }
            setSelectedResident(item.id)
            go('A602')
          }}
          openContract={(item) => {
            setSelectedLease(item.id)
            go('A510')
          }}
        />
      )
    case 'A403':
    case 'A420': {
      const unit = units.list().find((item) => item.id === selectedUnit)
      const property = properties.list().find((item) => item.id === unit?.propertyId)
      if (!unit || !property) return <MissingUnit />
      if (main === 'A420')
        return (
          <OccupiedEdit
            key={unit.id}
            property={property}
            unit={unit}
            onSave={(changes) =>
              commit(() => {
                units.update(unit.id, { ...unit, ...changes })
                go('A403', 'Datos actualizados.')
              })
            }
            onCancel={() => go('A403')}
            onViewLease={() => {
              setSelectedLease(demoLeases[0].id)
              go('A502')
            }}
          />
        )
      return (
        <OccupiedDetail
          property={property}
          unit={unit}
          stay={{ tenantName: 'Inquilino de ejemplo', rentCents: unit.rentCents }}
          amountsHidden={amountsHidden}
          onHistory={() => go('A412')}
          onEdit={() => go('A420')}
          onLease={() => {
            setSelectedLease(demoLeases[0].id)
            go('A502')
          }}
          onAccess={() => go('A607')}
          onServices={() => go('A801')}
          onPayments={() => go('A701')}
          onBack={back}
        />
      )
    }
    case 'A305':
    case 'A306':
    case 'A307':
      return (
        <RegisterProperty
          save={(id: string, draft: PropertyDraft) => properties.register(id, draft)}
          addUnit={(id) => {
            selectProperty(id)
            go('A405')
          }}
        />
      )
    case 'A201':
    case 'A209':
    case 'A210':
    case 'A212':
    case 'A203':
    case 'A211':
      return (
        <Portfolio
          properties={properties.list()}
          units={units.list()}
          period={period}
          hidden={amountsHidden}
          setHidden={setAmountsHidden}
          openProperty={(id) => {
            selectProperty(id)
            go('A304')
          }}
          openPeriod={openPeriod}
        />
      )
    case 'A301':
    case 'A302':
      return (
        <BrowseProperties
          properties={properties.list()}
          archivedProperties={properties.archived()}
          units={units.list()}
          filters={filters}
          setFilters={setFilters}
          openProperty={(id) => {
            selectProperty(id)
            go('A304')
          }}
          openUnit={(unit) => {
            selectProperty(unit.propertyId)
            selectUnit(unit.id)
            go(unitDetailView(unit))
          }}
        />
      )
    case 'A304':
      return (
        <>
          <PropertyDetail
            openExpenses={(name) => {
              report.setFilters((old) => ({ ...old, properties: [name] }))
              report.setCollectionScope(null)
              go('A1203')
            }}
            property={properties.list().find((property) => property.id === selectedProperty)}
            units={units.list()}
            addUnit={(id) => {
              selectProperty(id)
              go('A405')
            }}
            openArchive={(id) => go(properties.hasActiveLease(id) ? 'A311' : 'A312')}
            openHistory={() => {
              selectUnit('')
              go('A412')
            }}
            openUnit={(id) => {
              selectUnit(id)
              const unit = units.list().find((item) => item.id === id)
              if (unit) go(unitDetailView(unit))
            }}
          />
          <ArchiveProperty
            property={properties.list().find((property) => property.id === selectedProperty)}
            blocked={
              properties.list().some((property) => property.id === selectedProperty)
                ? properties.hasActiveLease(selectedProperty)
                : false
            }
            archive={(id) => properties.archive(id)}
          />
          <ChangeCover
            property={properties.list().find((property) => property.id === selectedProperty)}
            save={(id, draft) => properties.update(id, draft)}
          />
        </>
      )
    case 'A309':
      return (
        <EditProperty
          property={properties.list().find((property) => property.id === selectedProperty)}
          save={(id, draft) => properties.update(id, draft)}
        />
      )
    case 'A313':
    case 'A314':
      return (
        <ArchivedProperties
          properties={properties.archived()}
          restored={properties.list().find((property) => property.id === selectedProperty)}
          restore={(id) => {
            properties.restore(id)
            selectProperty(id)
          }}
        />
      )
    case 'A405':
    case 'A408':
    case 'A409':
    case 'A410':
      return (
        <RegisterUnit
          properties={properties.list()}
          units={units}
          initialPropertyId={selectedProperty}
          preparePublication={(unit) => publicationFromUnit(unit, 'A1017')}
          openExisting={(unit) => {
            selectProperty(unit.propertyId)
            selectUnit(unit.id)
            go(unitDetailView(unit))
          }}
        />
      )
    case 'A401':
    case 'A402':
    case 'A419':
      return (
        <BrowseUnits
          properties={properties.list()}
          units={units.list()}
          type={unitType}
          setType={setUnitType}
          openOccupied={(unit) => {
            selectProperty(unit.propertyId)
            selectUnit(unit.id)
            go('A403')
          }}
          openUnit={(unit) => {
            selectProperty(unit.propertyId)
            selectUnit(unit.id)
            go(unitDetailView(unit))
          }}
        />
      )
    case 'A404':
    case 'A415':
    case 'A417':
    case 'A418': {
      const unit = units
        .list()
        .find(
          (item) =>
            item.id === selectedUnit &&
            properties.list().some((property) => property.id === item.propertyId),
        )
      return (
        <>
          <UnitDetail
            unit={unit}
            property={properties.list().find((property) => property.id === unit?.propertyId)}
            unblock={(id) => units.unblock(id)}
            openPublication={(unit) => publicationFromUnit(unit, 'A1014')}
          />
          <BlockUnit
            key={unit?.id ?? 'missing'}
            unit={unit}
            block={(id, details) => units.block(id, details)}
          />
        </>
      )
    }
    case 'A411':
    case 'A421':
    case 'A422': {
      const unit = units.list().find((item) => item.id === selectedUnit)
      return (
        <EditUnit
          key={unit?.id ?? 'missing'}
          unit={unit}
          property={properties.list().find((property) => property.id === unit?.propertyId)}
          save={(id, changes) => {
            units.update(id, changes)
          }}
        />
      )
    }
    case 'A412':
    case 'A413': {
      if (selectedUnit === 'demo-history')
        return (
          <>
            <p>
              Datos de demostración. El historial real estará disponible al integrar alquileres.
            </p>
            <OccupancyHistory
              property={{ name: 'Inmueble de ejemplo', district: 'Distrito de ejemplo' }}
              unit={{ type: 'Departamento', number: '103', floor: 'Piso de ejemplo' }}
              stays={[
                {
                  id: 'example',
                  tenantName: 'Inquilino de ejemplo',
                  startsOn: '2024-01-01',
                  endsOn: '2024-12-31',
                  current: false,
                },
              ]}
              selectedStayId={main === 'A413' ? 'example' : undefined}
              onSelectStay={() => go('A413')}
              onBack={() => go('A412')}
            />
          </>
        )
      const unit = units.list().find((item) => item.id === selectedUnit)
      const property = properties
        .list()
        .find((item) => item.id === (unit?.propertyId ?? selectedProperty))
      if (!unit && property && main === 'A412') {
        const spaces = units.list().filter((item) => item.propertyId === property.id)
        return (
          <div className="p-flow">
            <p>Selecciona un espacio de {property.name} para consultar su historial.</p>
            {spaces.length ? (
              spaces.map((space) => (
                <ListRow
                  key={space.id}
                  leading="doorOpen"
                  title={`${space.type} ${space.number}`}
                  onOpen={() => {
                    selectUnit(space.id)
                    go('A412')
                  }}
                />
              ))
            ) : (
              <Notice>Este inmueble aún no tiene espacios registrados.</Notice>
            )}
          </div>
        )
      }
      if (!unit || !property) return <MissingUnit />
      return (
        <>
          <p>Datos de demostración. El historial real estará disponible al integrar alquileres.</p>
          <OccupancyHistory
            property={property}
            unit={unit}
            stays={[
              {
                id: 'example',
                tenantName: 'Inquilino de ejemplo',
                startsOn: '2024-01-01',
                endsOn: '2024-12-31',
                current: false,
              },
            ]}
            selectedStayId={main === 'A413' ? 'example' : undefined}
            onSelectStay={() => go('A413')}
            onBack={() => go('A412')}
          />
        </>
      )
    }
    case 'A1301':
      return <AdminSettings />
    case 'I801':
      return <TenantProfile />
    case 'A1302':
    case 'I802':
    case 'I803':
      return <EditProfile />
    case 'A1303':
    case 'A1304':
    case 'A1314':
      return <ManagePaymentMethods />
    case 'A1305':
    case 'I804':
      return <NotificationSettings />
    case 'A1306':
    case 'A1307':
    case 'A1317':
    case 'I805':
    case 'I806':
    case 'I810':
      return <SecuritySettings />
    case 'A1308':
    case 'I901':
    case 'I903':
      return <ManageSessions />
    case 'A1309':
    case 'I807':
    case 'I808':
      return <AccessibilitySettings />
    case 'A1310':
    case 'A1311':
      return (
        <HelpCenter
          onAdjustPayment={() => {
            setSelectedProof(demoProofs[0])
            go('A728')
          }}
        />
      )
    case 'A1312':
    case 'A1319':
      return <SupportRequest />
    case 'A1318':
      return <InstallApp prompt={prompt} clear={clear} />
    case 'I907':
      return <MyLease />
    case 'I201':
    case 'I202':
    case 'I203':
    case 'I204':
      return session.lease ? (
        <>
          {main === 'I202' || main === 'I203' ? (
            <TenantInbox key={'inbox-' + session.lease.stayId} />
          ) : (
            <TenantHome onSubmitProof={() => setProofOpen(true)} />
          )}
          <SubmitProof
            key={'home-proof-' + session.lease.stayId}
            open={proofOpen}
            onClose={() => setProofOpen(false)}
            onStatus={() => go('I409')}
          />
          <div className="p-mobile">
            <TenantBottomNavigation />
          </div>
        </>
      ) : (
        <Notice icon="info">No hay una estancia disponible.</Notice>
      )
    case 'I401':
    case 'I402':
    case 'I403':
    case 'I409':
    case 'I410':
    case 'I412':
    case 'I413':
    case 'I414':
    case 'I415':
    case 'I416':
    case 'I417':
      return session.lease ? (
        <>
          {['I401', 'I414', 'I415', 'I417'].includes(main) ? (
            <TenantBalance
              key={'balance-' + session.lease.stayId}
              onSubmitProof={() => setProofOpen(true)}
            />
          ) : main === 'I402' || main === 'I403' ? (
            <PaymentInstructions onSubmitProof={() => setProofOpen(true)} />
          ) : main === 'I412' ? (
            <PaymentConfirmation />
          ) : main === 'I413' ? (
            <ViewReceipt person="Titular de ejemplo" amount="S/ 1,310" onBack={() => go('I414')} />
          ) : (
            <ProofStatus onCorrect={() => setProofOpen(true)} />
          )}
          <SubmitProof
            key={'proof-' + session.lease.stayId + (main === 'I410' ? '-correction' : '')}
            open={proofOpen}
            onClose={() => setProofOpen(false)}
            correction={main === 'I410'}
            onStatus={() => go('I409')}
          />
          <div className="p-mobile">
            <TenantBottomNavigation />
          </div>
        </>
      ) : (
        <Notice icon="info">No hay una estancia disponible.</Notice>
      )
    case 'I301':
    case 'I302':
    case 'I303':
    case 'I304':
    case 'I305':
      return <TenantLease />
    default:
      return null
  }
}
export function Private({
  prompt,
  clear,
  portfolio,
  selectedProperty,
  selectProperty,
  selectedUnit,
  selectUnit,
  unitType,
  setUnitType,
  search,
  setSearch,
  noticesRead,
  setNoticesRead,
  period,
  setPeriod,
  amountsHidden,
  setAmountsHidden,
}: {
  prompt?: InstallPrompt
  clear: () => void
  portfolio: { properties: DemoPropertyRepository; units: DemoUnitRepository }
  selectedProperty: string
  selectProperty: (id: string) => void
  selectedUnit: string
  selectUnit: (id: string) => void
  unitType: string
  setUnitType: (type: string) => void
  search: { query: string; category: number }
  setSearch: (search: { query: string; category: number }) => void
  noticesRead: boolean
  setNoticesRead: (read: boolean) => void
  period: string
  setPeriod: (period: string) => void
  amountsHidden: boolean
  setAmountsHidden: (value: boolean) => void
}) {
  const { properties, units } = portfolio
  const [publicationSource, setPublicationSource] = useState<PublicationSource | null>(null)
  const [publicationNewRequest, setPublicationNewRequest] = useState(0)
  const [filters, setFilters] = useState<PropertyFilters>({
    query: '',
    district: '',
    availability: 'all',
  })
  const [selectedProof, setSelectedProof] = useState<DemoProof>(demoProofs[0])
  const [selectedDebt, setSelectedDebt] = useState<DemoDebt>(demoDebts[0])
  const [contact, setContact] = useState<DemoContact>(demoContacts[0])
  const { admin, main, view, demo, back, go } = usePrivate()
  const previousPublicationView = useRef(main)
  useEffect(() => {
    if (main === 'A1003' && previousPublicationView.current !== 'A1004') setPublicationSource(null)
    previousPublicationView.current = main
  }, [main])
  const home = main === 'I801',
    lease = main === 'I907'
  const activeUnit = units
    .list()
    .find(
      (unit) =>
        unit.id === selectedUnit &&
        properties.list().some((property) => property.id === unit.propertyId),
    )
  const activeProperty = properties.list().find((property) => property.id === selectedProperty)
  const title =
    main === 'A304' && activeProperty
      ? activeProperty.name
      : ['A417', 'A418'].includes(main) && activeUnit
        ? `${activeUnit.type} ${activeUnit.number}`
        : main === 'A501'
          ? 'Contratos'
          : main === 'A601'
            ? 'Directorio'
            : main === 'A1301' || home
              ? 'Mi cuenta'
              : main === 'I805'
                ? 'Acceso y privacidad'
                : titles[main]
  return (
    <div className="p-shell" data-view={view} data-main={main}>
      {admin ? <AdminSidebar /> : <TenantSidebar />}
      <main className="p-main">
        {admin ? (
          <AdminTopbar period={periodLabel(period)} openPeriod={() => go('A208')} />
        ) : (
          <TenantTopbar />
        )}
        <div className={'p-grid' + (lease ? ' lease' : '') + (home ? ' t-home' : '')}>
          {!lease &&
            (admin ? (
              /^A12\d\d$/.test(main) ? (
                <ReportContext />
              ) : /^A11\d\d$/.test(main) ? (
                <AdminVisitsContext />
              ) : /^A10\d\d$/.test(main) ? (
                <AdminPublicationContext
                  source={publicationSource}
                  onNew={() => {
                    setPublicationSource(null)
                    setPublicationNewRequest((current) => current + 1)
                  }}
                />
              ) : /^A9/.test(main) ? (
                <AdminCommunicationContext contact={contact} />
              ) : /^A[234]/.test(main) ? (
                <PortfolioContext
                  properties={properties.list()}
                  units={units.list()}
                  selectedProperty={selectedProperty}
                  selectedUnit={selectedUnit}
                  selectUnit={selectUnit}
                />
              ) : /^A8/.test(main) ? (
                <AdminUtilitiesContext />
              ) : /^A7/.test(main) ? (
                <CollectionsContext
                  selectedProof={selectedProof}
                  onReview={(proof) => {
                    setSelectedProof(proof)
                    go(proof.id === 'andres' ? 'A723' : 'A707')
                  }}
                  onDebt={(debt) => {
                    setSelectedDebt(debt)
                    go('A703')
                  }}
                />
              ) : /^A[56]/.test(main) ? (
                <PeopleContext />
              ) : (
                <AdminContextPanel />
              )
            ) : main.startsWith('I6') || main.startsWith('I7') ? (
              <TenantCommunicationContext />
            ) : main.startsWith('I5') ? (
              <TenantUtilitiesContext />
            ) : main.startsWith('I2') || main.startsWith('I3') || main.startsWith('I4') ? (
              <TenantStayContext />
            ) : (
              <TenantContextPanel />
            ))}
          <section
            className={lease ? 'p-lease-frame' : 'p-card p-detail p-flow'}
            onFocusCapture={(event) => {
              if (!/^(A9|I6|I7)/.test(main)) return
              const element = event.target
              if (element instanceof HTMLElement)
                window.setTimeout(() => {
                  if (
                    element.isConnected &&
                    document.activeElement === element &&
                    element.matches(':focus-visible')
                  )
                    element.scrollIntoView({
                      block: 'nearest',
                      inline: 'nearest',
                      behavior: 'auto',
                    })
                }, 100)
            }}
          >
            <div
              className={'p-mobile-bar' + (home ? ' cover' : '')}
              style={
                home
                  ? {
                      backgroundImage:
                        'linear-gradient(transparent,#07182e7a),url(' + assets('verde') + ')',
                    }
                  : undefined
              }
            >
              {!home && (
                <IconButton icon="chevronLeft" variant="disc" label="Volver" onClick={back} />
              )}
              <h1 tabIndex={-1}>
                {['A304', 'A417', 'A418'].includes(main) ? title : titles[main]}
              </h1>
              <IconButton
                icon="ellipsis"
                label="Opciones de prueba"
                variant={home ? 'photo' : 'plain'}
                onClick={demo}
              />
            </div>
            {!lease && (
              <h2 className="p-wide" tabIndex={-1}>
                {title}
              </h2>
            )}
            <Task
              prompt={prompt}
              clear={clear}
              properties={properties}
              units={units}
              selectedProperty={selectedProperty}
              selectProperty={selectProperty}
              selectedUnit={selectedUnit}
              selectUnit={selectUnit}
              filters={filters}
              setFilters={setFilters}
              unitType={unitType}
              setUnitType={setUnitType}
              search={search}
              setSearch={setSearch}
              openPeriod={() => go('A208')}
              noticesRead={noticesRead}
              setNoticesRead={setNoticesRead}
              period={period}
              amountsHidden={amountsHidden}
              setAmountsHidden={setAmountsHidden}
              selectedProof={selectedProof}
              setSelectedProof={setSelectedProof}
              selectedDebt={selectedDebt}
              setSelectedDebt={setSelectedDebt}
              contact={contact}
              setContact={setContact}
              publicationSource={publicationSource}
              setPublicationSource={setPublicationSource}
              publicationNewRequest={publicationNewRequest}
            />
          </section>
        </div>
      </main>
      {admin &&
        ['A201', 'A203', 'A209', 'A210', 'A211', 'A212', 'A301', 'A701', 'A901', 'A910'].includes(
          main,
        ) && <AdminBottomNavigation />}
      {!admin && ['I601', 'I604', 'I608'].includes(main) && (
        <div className="p-mobile p6-bottom">
          <TenantBottomNavigation />
        </div>
      )}
      <SignOut />
      {admin && <ManagementMenu />}
      {admin && (view === 'A803' || view === 'A804') && main !== 'A801' && <DistributeWater />}
      {admin && (
        <QuickActions
          startUnit={() => {
            selectProperty('')
            go('A405')
          }}
        />
      )}
      {view === 'A208' && (
        <SelectPeriod
          value={period}
          close={back}
          apply={(value) => {
            setPeriod(value)
            back()
          }}
        />
      )}
    </div>
  )
}
