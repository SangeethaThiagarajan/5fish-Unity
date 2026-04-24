// 5fish search datasources — pt15 indexes only
export const gapSearchConfig = {
  bundledIndexPath: '/indexes',
  dataSources: {
    languages: {
      algorithm: 'pt15',
      dataType: 'language',
      feedName: 'languages',
      idProperty: 'id',
      protected: false,
      feedFilter: { content: { ne: null } },
      indexedProperties: {
        id: 'string',
        name: 'string',
        keywords: 'string',
        description: 'string',
        countries: 'enum[]',
      },
      boostProperties: {
        id: 3.0,
        name: 2.5,
        keywords: 0.5,
      },
      storedProperties: [
        'name',
        'vernacular',
        'isoName',
        'isoCode',
        'names',
        'description',
        'icon',
        'thumbUrl',
        'rank',
        'sample',
      ],
      filters: {
        Countries: 'countries',
      },
    },
    locations: {
      algorithm: 'pt15',
      dataType: 'location',
      feedName: 'locations',
      idProperty: 'id',
      protected: false,
      buildFilters: [
        // Only keep countries that have languages with content (regions kept via allowEmpty)
        {
          field: 'country',
          referencedBy: {
            feed: 'languages',
            field: 'countries',
            feedFilter: { content: { ne: null } },
            allowEmpty: true,
          },
        },
      ],
      indexedProperties: {
        id: 'string',
        title: 'string',
        keywords: 'string',
        description: 'string',
        altNames: 'string[]',
        country: 'enum',
        parent: 'enum',
      },
      boostProperties: {
        title: 2.5,
        keywords: 0.5,
      },
      storedProperties: ['title', 'description', 'icon', 'thumbUrl', 'rank'],
      filters: {
        Countries: 'country',
        Regions: 'parent',
      },
    },
    programs: {
      algorithm: 'pt15',
      dataType: 'program',
      feedName: 'programs',
      idProperty: 'id',
      protected: false,
      feedFilter: { recState: { eq: 'Available' } },
      indexedProperties: {
        id: 'string',
        name: 'string',
        keywords: 'string',
        description: 'string',
        progType: 'enum',
        countries: 'enum[]',
        langNo: 'enum',
      },
      boostProperties: {
        id: 3.0,
        name: 2.5,
        keywords: 0.5,
      },
      storedProperties: ['name', 'progtime', 'description', 'icon', 'thumbUrl', 'rank', 'langName', 'progType'],
      filters: {
        'Program Types': 'progType',
        Countries: 'countries',
        Languages: 'langNo',
      },
    },
  },
}
