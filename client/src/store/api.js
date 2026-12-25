import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

export const api = createApi({
  baseQuery: fetchBaseQuery({ baseUrl: '/api' }),
  tagTypes: ['Session', 'Movie', 'Mine'],
  endpoints: (build) => ({
    config: build.query({ query: () => '/config' }),
    me: build.query({ query: () => '/auth/me', transformResponse: (r) => r.user, providesTags: ['Session'] }),
    signIn: build.mutation({
      query: ({ mode, ...body }) => ({ url: `/auth/${mode}`, method: 'POST', body }),
      invalidatesTags: (_r, error) => (error ? [] : ['Session', 'Mine', 'Movie']),
    }),
    signOut: build.mutation({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
    }),
    movies: build.query({ query: (params) => ({ url: '/movies', params }), providesTags: ['Movie'] }),
    genres: build.query({ query: () => '/movies/genres', transformResponse: (r) => r.genres }),
    movie: build.query({ query: (slug) => `/movies/${slug}`, providesTags: ['Movie'] }),
    home: build.query({ query: () => '/me/home', providesTags: ['Mine'] }),
    watchlist: build.query({ query: () => '/me/watchlist', providesTags: ['Mine'] }),
    saveMovie: build.mutation({
      query: ({ slug, saved }) => ({ url: `/me/watchlist/${slug}`, method: saved ? 'PUT' : 'DELETE' }),
      invalidatesTags: ['Session', 'Mine'],
    }),
    rateMovie: build.mutation({
      query: ({ slug, value }) => ({ url: `/me/ratings/${slug}`, method: 'PUT', body: { value } }),
      invalidatesTags: ['Movie', 'Mine'],
    }),
    // Saved every few seconds while watching, so it refreshes nothing by itself.
    saveProgress: build.mutation({
      query: ({ slug, ...body }) => ({ url: `/me/progress/${slug}`, method: 'PUT', body }),
    }),
  }),
});

export const {
  useConfigQuery, useMeQuery, useSignInMutation, useSignOutMutation, useMoviesQuery, useGenresQuery,
  useMovieQuery, useHomeQuery, useWatchlistQuery, useSaveMovieMutation, useRateMovieMutation, useSaveProgressMutation,
} = api;

export const errorText = (error) =>
  error?.data?.error ?? 'We could not reach the server. Check your connection and try again.';
