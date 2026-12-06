# Glossary Map

## Contexts

- [Reusable UI](./packages/ui/GLOSSARY.md): the base component system and design vocabulary of `@layerd/ui`, shared by every app
- [Play](./apps/play/GLOSSARY.md): Play's sections, prototypes and their versions, the App Bar, and the split lib every app moves to
- [Trident business](./docs/trident/GLOSSARY.md): the vocabulary of Trident Cubed's survey business, the Report Generator and the apps

## Relationships

- **Trident business → Reusable UI**: apps compose reusable UI components; the UI context never depends on business terms
- **Play → Reusable UI**: Play shows the library's components and builds its own pieces from them; the library never depends on Play
