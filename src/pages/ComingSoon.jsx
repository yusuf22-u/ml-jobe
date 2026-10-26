import PageHeader from '../components/PageHeader';

export default function ComingSoon({ title }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="panel px-6 py-16 text-center">
        <p className="text-lg font-semibold text-ink-900">This screen is built in a later step</p>
        <p className="mt-1 text-muted">The data it needs is already available from the API.</p>
      </div>
    </>
  );
}