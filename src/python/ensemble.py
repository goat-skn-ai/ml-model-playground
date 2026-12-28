def fit_model(rows):
    processor = make_processor()
    inputs = X.iloc[rows]
    values = processor.fit_transform(inputs) if processor else inputs.to_numpy()
    model = Estimator(random_state=42, **settings)
    model.fit(values, y[rows])
    return processor, model


def transform(fitted, rows):
    processor, _ = fitted
    inputs = X.iloc[rows]
    return processor.transform(inputs) if processor else inputs.to_numpy()


def predict(fitted, rows):
    values = transform(fitted, rows)
    model = fitted[1]
    # classification
    probability = model.predict_proba(values)[:, positive]
    chosen = probability > threshold if positive else probability >= threshold
    return np.where(chosen, positive, 1 - positive), probability
    # end classification
    # regression
    return model.predict(values), None
    # end regression


def learned(fitted, rows):
    processor, model = fitted
    names = processor.get_feature_names_out() if processor else X.columns
    info = dict(rows=len(rows), features=list(names), nodes=[],
                importance=model.feature_importances_.tolist())
    if hasattr(model, 'oob_score_'):
        info['oob'] = float(model.oob_score_)
        print('OOB', info['oob'])
    print('특성 중요도', dict(zip(names, info['importance'])))
    return info
