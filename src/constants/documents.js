export const documentTypes = [
  { value: 'CC', label: 'Cédula de ciudadanía' },
  { value: 'TI', label: 'Tarjeta de identidad' },
  { value: 'CE', label: 'Cédula de extranjería' },
  { value: 'PA', label: 'Pasaporte' },
];

export const documentTypeLabels = Object.fromEntries(
  documentTypes.map(({ value, label }) => [value, label]),
);
